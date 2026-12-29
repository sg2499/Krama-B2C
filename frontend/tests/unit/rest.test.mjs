import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { addDays, daysBetween, formatDay, formatDayLong, latestSunday } from "../../.test-build/lib/dates.mjs";
import { markSample } from "../../.test-build/lib/sampleMarking.mjs";
import { planWeek, sundayPage } from "../../.test-build/lib/week.mjs";
import { CHAPTERS, TITLES, findSkill } from "../../.test-build/lib/sample/course.mjs";
import { DEFAULT_PREFERENCES, startingRecords } from "../../.test-build/lib/sample/family.mjs";
import { STEP_SIZE, emptyRecord, statusOf } from "../../.test-build/lib/path.mjs";

const T = "2026-12-23";

describe("dates", () => {
  test("cross a year end and a leap day", () => {
    assert.equal(addDays("2026-12-30", 7), "2027-01-06");
    assert.equal(addDays("2028-02-28", 1), "2028-02-29");
    assert.equal(daysBetween("2026-12-23", "2027-01-06"), 14);
  });
  test("read as a person writes them", () => {
    assert.equal(formatDay(T), "23 Dec 2026");
    assert.equal(formatDayLong(T), "Wednesday, 23 Dec");
  });
  test("the latest Sunday", () => {
    assert.equal(latestSunday(T), "2026-12-20");
    assert.equal(latestSunday("2026-12-20"), "2026-12-20");
  });
});

describe("sample marking", () => {
  const q = { kind: "fraction", answer: "3/4", simplest: true };
  test("accepts the simplest form, spaced or not", () => {
    assert.equal(markSample(q, "3/4").right, true);
    assert.equal(markSample(q, " 3 / 4 ").right, true);
  });
  test("says when a right value is not simplest", () => assert.deepEqual(markSample(q, "6/8"), { right: false, reason: "not-simplest" }));
  test("never divides by nothing", () => {
    for (const bad of ["3/0", "", "abc", "3"]) assert.deepEqual(markSample(q, bad), { right: false, reason: "not-a-fraction" });
    assert.deepEqual(markSample(q, "4/3"), { right: false });
  });
});

describe("the sample course", () => {
  const { skill } = findSkill("equivalent-fractions");
  const qs = skill.content.questions;
  test("every step has the questions it needs, and none repeats", () => {
    for (const [step, size] of Object.entries(STEP_SIZE)) assert.equal(qs.filter((q) => q.step === step).length, size, step);
    assert.equal(new Set(qs.map((q) => q.prompt)).size, qs.length);
  });
  test("every choice question names an answer that exists", () => {
    for (const c of CHAPTERS) for (const s of c.skills) for (const q of s.content?.questions ?? []) {
      if (q.kind === "choice") assert.ok(q.choices.some((o) => o.id === q.answer), q.id);
      else if (q.kind === "fraction") assert.equal(markSample(q, q.answer).right, true, q.id);
    }
  });
  test("each practice question has a Buddy question with one right reply; no check has one", () => {
    for (const q of qs) {
      if (["practise", "apply", "fix"].includes(q.step)) assert.equal(q.buddyAsk?.options.filter((o) => o.right).length, 1, q.id);
      else assert.equal(q.buddyAsk ?? q.hint, undefined, q.id);
    }
  });
  test("skill ids are unique", () => {
    const ids = CHAPTERS.flatMap((c) => c.skills.map((s) => s.id));
    assert.equal(new Set(ids).size, ids.length);
  });
  test("the finished sample skill really is Mastered, on questions that exist", () => {
    const record = startingRecords()["perimeter-and-area"];
    assert.equal(statusOf(record, T), "mastered");
    const known = findSkill("perimeter-and-area").skill.content.questions;
    for (const a of [...record.start, ...record.practise, ...record.apply, ...record.fix, ...record.check.answers, ...record.followup.answers]) {
      const q = known.find((x) => x.id === a.questionId);
      assert.ok(q, a.questionId);
      assert.equal(markSample(q, a.given).right, a.right, a.questionId);
    }
  });
});

describe("the weekly plan", () => {
  const base = { today: T, prefs: DEFAULT_PREFERENCES, current: { id: "equivalent-fractions", title: "Equivalent Fractions" }, upNext: [{ id: "c2-s7", title: "Generate" }], records: {}, titles: TITLES };
  test("seven days, today first, resting on days off", () => {
    const plan = planWeek(base);
    assert.equal(plan.length, 7);
    assert.equal(plan[0].day, T);
    assert.match(plan[0].title, /Starting Check/);
    assert.equal(plan[3].kind, "rest");
  });
  test("a second check is placed on its own day, even a day off", () => {
    const done = { openedOn: "2026-12-20", finishedOn: "2026-12-20", answers: [1, 2].map((q) => ({ questionId: q, given: "", right: true, tries: 1, helped: false, on: "2026-12-20" })) };
    const plan = planWeek({ ...base, records: { "perimeter-and-area": { ...startingRecords()["perimeter-and-area"], check: done, followup: undefined } } });
    assert.deepEqual([plan[4].day, plan[4].kind], ["2026-12-27", "check"]);
  });
  test("no two working days say the same thing", () => {
    const titles = planWeek({ ...base, upNext: [{ id: "a", title: "A" }, { id: "b", title: "B" }] }).filter((p) => p.kind === "work").map((p) => p.title);
    assert.equal(new Set(titles).size, titles.length);
    assert.equal(titles.length, 5);
  });
  test("a skill that has begun carries on from its own step", () => {
    const plan = planWeek({ ...base, records: { "equivalent-fractions": { ...emptyRecord(), start: [1, 2].map(() => ({ right: true })), learnedOn: "2026-12-22" } } });
    assert.match(plan[0].title, /: Practise and Apply$/);
    assert.match(plan[1].title, /: Check Alone$/);
  });
  test("a school test takes the whole day", () => {
    assert.equal(planWeek({ ...base, prefs: { ...DEFAULT_PREFERENCES, testOn: "2026-12-25" } })[2].kind, "test");
  });
});

describe("the Sunday Page", () => {
  test("counts only that week, from the child's own answers", () => {
    const page = sundayPage(startingRecords(), T);
    assert.deepEqual([page.from, page.sunday, page.daysPractised, page.answered, page.alone, page.withHelp], ["2026-12-14", "2026-12-20", 1, 2, 2, 0]);
    assert.deepEqual(page.proved, [{ skillId: "perimeter-and-area", again: true, on: "2026-12-15", apart: 7 }]);
  });
  test("an empty week is empty, not invented", () => {
    const page = sundayPage({ a: emptyRecord() }, T);
    assert.deepEqual([page.daysPractised, page.answered, page.proved.length], [0, 0, 0]);
  });
});
