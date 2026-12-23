// What the live scan of 23 Dec 2026 found, one test for each rule that changed.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import * as path from "../../.test-build/lib/path.mjs";
import * as marking from "../../.test-build/lib/sampleMarking.mjs";
import { planWeek, sundayPage } from "../../.test-build/lib/week.mjs";
import { TITLES } from "../../.test-build/lib/sample/course.mjs";
import { DEFAULT_PREFERENCES } from "../../.test-build/lib/sample/family.mjs";

const { emptyRecord, STEPS } = path;
const T = "2026-12-23"; // a Wednesday
const ok = (id, extra = {}) => ({ questionId: id, given: "A", right: true, tries: 1, helped: false, on: T, ...extra });
const current = { id: "equivalent-fractions", title: "Equivalent Fractions" };
const upNext = { id: "c2-s7", title: "Generate Equivalent Fractions" };
const upTo = (step, extra = {}) => {
  const at = STEPS.indexOf(step);
  const r = emptyRecord();
  if (at > 0) r.start = [ok(1), ok(2, { right: false })];
  if (at > 1) r.learnedOn = T;
  if (at > 2) r.practise = [ok(3), ok(4), ok(5)];
  if (at > 3) r.apply = [ok(6)];
  if (at > 5) r.check = { openedOn: T, finishedOn: T, answers: [ok(8), ok(9)] };
  return { ...r, ...extra };
};
const load = async () => (await import("../../.test-build/lib/today.mjs"));
const job = async (record, over = {}) =>
  (await load()).todayJob({ today: T, prefs: DEFAULT_PREFERENCES, records: { [current.id]: record }, current, upNext, titles: TITLES, stoppedOn: null, ...over });

describe("alone means one thing", () => {
  test("right, first try, no help", () => {
    assert.equal(path.isAlone(ok(1)), true);
    for (const not of [{ right: false }, { helped: true }, { tries: 2 }]) assert.equal(path.isAlone(ok(1, not)), false);
  });
});

describe("a 0 at the bottom", () => {
  const q = { kind: "fraction", answer: "3/4", simplest: true };
  test("is handed back, not marked", () => {
    for (const zero of ["6/0", "0/0", "6/00", " 6 / 0 "]) assert.equal(marking.isOverZero(q, zero), true, zero);
    for (const fine of ["6/10", "0/4", "6/8", ""]) assert.equal(marking.isOverZero(q, fine), false, fine);
    assert.equal(marking.isOverZero({ kind: "choice" }, "A"), false);
  });
});

describe("the Sunday Page is honest about help", () => {
  const record = upTo("check", { practise: [ok(3), ok(4, { helped: true }), ok(5, { right: false, helped: true })], apply: [ok(6, { tries: 2, helped: true })] });
  const page = sundayPage({ a: record }, "2026-12-27");
  test("the Starting Check, which has no marks, is not counted", () => assert.equal(page.answered, 4));
  test("alone and with help are told apart", () => assert.deepEqual([page.alone, page.withHelp], [1, 2]));
  test("a day with only a Starting Check is still a day of practice", () => assert.deepEqual([sundayPage({ a: upTo("learn") }, "2026-12-27").daysPractised, sundayPage({ a: upTo("learn") }, "2026-12-27").answered], [1, 0]));
});

describe("Today follows the plan", () => {
  test("a working day has one job", async () => {
    const j = await job(upTo("practise", { learnedOn: "2026-12-22" }));
    assert.deepEqual([j.kind, j.heading, j.href], ["work", "Practise", "/step/equivalent-fractions"]);
  });
  test("a day off is a day off, and the child may still go on", async () => {
    const j = await job(upTo("practise", { learnedOn: "2026-12-22" }), { prefs: { ...DEFAULT_PREFERENCES, days: [1, 2] } });
    assert.deepEqual([j.kind, j.heading, j.href], ["rest", "Rest Day", "/step/equivalent-fractions"]);
    assert.match(j.detail, /Wednesdays free.*Practise is next/);
  });
  test("a test day has no new work", async () => assert.equal((await job(upTo("practise"), { prefs: { ...DEFAULT_PREFERENCES, testOn: T } })).kind, "test"));
  test("a child who stopped has stopped, for that day only", async () => {
    const j = await job(upTo("apply"), { stoppedOn: T });
    assert.deepEqual([j.kind, j.heading], ["stopped", "Done for Today"]);
    assert.equal((await job(upTo("apply"), { stoppedOn: "2026-12-22" })).kind, "work");
  });
  test("an open check comes before everything", async () => {
    const j = await job(upTo("check", { check: { openedOn: T, answers: [] } }), { stoppedOn: T, prefs: { ...DEFAULT_PREFERENCES, days: [1], testOn: T } });
    assert.equal(j.kind, "check-open");
  });
  test("a second check that is due opens on a day off, as the plan says", async () => {
    const j = await job(upTo("followup"), { today: "2027-01-02", prefs: DEFAULT_PREFERENCES });
    assert.deepEqual([j.kind, j.heading], ["work", "Check Again"]);
  });
  test("while a check waits, its date is given", async () => assert.match((await job(upTo("followup"))).detail, /Wednesday, 30 Dec/));
  test("Mastered is never a dead end", async () => {
    const both = { openedOn: "2026-12-30", finishedOn: "2026-12-30", answers: [ok(10), ok(11)] };
    const record = upTo("followup", { followup: both });
    const that = await job(record, { today: "2026-12-30" });
    assert.deepEqual([that.heading, that.more?.href], ["Mastered", "/skill/c2-s7"]);
    const after = await job(record, { today: "2026-12-31" });
    assert.deepEqual([after.kind, after.skill.id, after.href], ["next-skill", "c2-s7", "/skill/c2-s7"]);
  });
  test("a day off is a day off after a check too: waiting, fresh check, Mastered", async () => {
    const both = { openedOn: "2026-12-30", finishedOn: "2026-12-30", answers: [ok(10), ok(11)] };
    const failed = { openedOn: T, finishedOn: T, answers: [ok(8), ok(9, { right: false })] };
    for (const [name, record, today] of [
      ["waiting", upTo("followup"), "2026-12-26"],
      ["fresh check", upTo("followup", { check: failed, recoveredOn: T }), "2026-12-26"],
      ["Mastered", upTo("followup", { followup: both }), "2027-01-02"],
    ]) {
      const j = await job(record, { today });
      const [first] = planWeek({ today, prefs: DEFAULT_PREFERENCES, records: { [current.id]: record }, current, upNext: [upNext], titles: TITLES });
      assert.deepEqual([j.kind, j.heading, first.kind], ["rest", "Rest Day", "rest"], name);
    }
  });
  test("a skill with no questions yet is never called today's job", async () => {
    const j = await job(upTo("followup"), { today: "2026-12-24" });
    assert.equal(j.kind, "next-skill");
    assert.doesNotMatch(j.note, /one job/);
  });
  test("Today and the plan agree on every kind of day", async () => {
    for (const [name, record, over] of [
      ["work", upTo("apply"), {}],
      ["rest", upTo("apply"), { prefs: { ...DEFAULT_PREFERENCES, days: [5] } }],
      ["test", upTo("apply"), { prefs: { ...DEFAULT_PREFERENCES, testOn: T } }],
      ["stopped", upTo("apply"), { stoppedOn: T }],
    ]) {
      const j = await job(record, over);
      const [first] = planWeek({ today: T, prefs: over.prefs ?? DEFAULT_PREFERENCES, records: { [current.id]: record }, current, upNext: [upNext], titles: TITLES, stopped: over.stoppedOn === T });
      assert.equal(j.kind, name);
      assert.equal(first.kind, { work: "work", rest: "rest", test: "test", stopped: "rest" }[name], name);
    }
  });
  test("the Buddy says what the day says", async () => {
    const { todayMoment } = await load();
    const { LINES } = await import("../../.test-build/lib/lines.mjs");
    const step = (name) => ({ kind: "step", step: name });
    for (const [kind, moment] of [["rest", "today-rest"], ["stopped", "today-stopped"], ["test", "today-test"], ["check-open", "today-open"], ["next-skill", "today-next"]]) assert.equal(todayMoment({ kind }, step("practise"), 9), moment);
    assert.equal(todayMoment({ kind: "work" }, step("practise"), 0), "today-practise");
    assert.equal(todayMoment({ kind: "work" }, step("practise"), 3), "today-back");
    assert.equal(todayMoment({ kind: "work" }, step("followup"), 7), "today-followup");
    assert.equal(todayMoment({ kind: "work" }, step("start"), null), "today-start");
    assert.equal(todayMoment({ kind: "work" }, step("start"), 8), "today-start", "a new skill is not a place where the child stopped");
    for (const name of STEPS) assert.ok(LINES[todayMoment({ kind: "work" }, step(name), 0)], name);
    for (const kind of ["recover", "fresh-check", "wait", "mastered"]) assert.ok(LINES[todayMoment({ kind: "done" }, { kind }, 0)], kind);
  });
  test("the test line reads as a person says it", async () => {
    const { testLine } = await load();
    assert.equal(testLine(T, T), "School test today.");
    assert.equal(testLine("2026-12-24", T), "School test tomorrow.");
    assert.equal(testLine("2026-12-26", T), "School test in 3 days.");
    assert.equal(testLine(null, T), null);
    assert.equal(testLine("2026-12-20", T), null);
  });
});
