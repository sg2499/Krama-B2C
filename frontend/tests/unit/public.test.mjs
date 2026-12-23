// Ship 2 of H1 (b), 23 Dec 2026: the public pages, "Done for Today" and the Sunday Page's words.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import * as path from "../../.test-build/lib/path.mjs";
import * as buddy from "../../.test-build/lib/buddy.mjs";
import { todayJob, todayMoment } from "../../.test-build/lib/today.mjs";
import { planWeek, sittingTitle } from "../../.test-build/lib/week.mjs";
import { learnerFrom } from "../../.test-build/lib/memory.mjs";
import { parseKept } from "../../.test-build/lib/kept.mjs";
import { TRY_SKILL, sampleProof, buddyExample } from "../../.test-build/lib/public.mjs";
import { PUBLIC_PAGES } from "../../.test-build/lib/publicPages.mjs";
import { STEPS_FOR_PARENTS } from "../../.test-build/lib/stepsForParents.mjs";
import { CHAPTERS, TITLES } from "../../.test-build/lib/sample/course.mjs";
import { DEFAULT_PREFERENCES } from "../../.test-build/lib/sample/family.mjs";
import { isMeasured, markSample } from "../../.test-build/lib/sampleMarking.mjs";

const T = "2026-12-23"; // a Wednesday
const Y = "2026-12-22";
const current = { id: "equivalent-fractions", title: "Equivalent Fractions" };
const upNext = { id: "c2-s7", title: "Generate Equivalent Fractions" };
const ok = (id, on = T, extra = {}) => ({ questionId: id, given: "A", right: true, tries: 1, helped: false, on, ...extra });
const read = (on) => ({ ...path.emptyRecord(), start: [ok(1, on), ok(2, on)], learnedOn: on });
const used = (on, extra = {}) => ({ ...read(Y), practise: [ok(3, on, extra), ok(4, on), ok(5, on)], apply: [ok(6, on)] });
const job = (record, more = {}) => todayJob({ today: T, prefs: DEFAULT_PREFERENCES, stoppedOn: null, titles: TITLES, current, upNext, ...more, records: { [current.id]: record } });
const plan = (record) => planWeek({ today: T, prefs: DEFAULT_PREFERENCES, current, upNext: [upNext], records: { [current.id]: record }, titles: TITLES });

describe("Done for Today means it", () => {
  for (const [name, record, waits] of [["after the lesson", read(T), "Practise"], ["after practice and the daily life question", used(T), "Check Alone"]])
    test(`${name}: Today, the plan and the Buddy all say so`, () => {
      const j = job(record);
      assert.deepEqual([j.kind, j.heading, j.action], ["done", "Done for Today", "Carry On Anyway"]);
      assert.match(j.detail, new RegExp(waits));
      assert.equal(todayMoment(j, path.nextFor(record, T), 0), "today-part-done");
      assert.equal(plan(record)[0].title, "Done for Today");
      assert.match(plan(record)[1].title, new RegExp(waits), "and the work moves to the next day");
      const learner = learnerFrom({ records: { [current.id]: record }, titles: TITLES, currentId: current.id, today: T, prefs: DEFAULT_PREFERENCES });
      for (const language of ["english", "hinglish"]) assert.match(buddy.buddyReply("what should I do", { mode: "open", name: "Anaya", learner, recent: [], language }).text, /finished today’s part|hissa ho gaya/);
    });
  test("the next day it is work again", () => {
    assert.deepEqual([job(read(Y)).kind, job(read(Y)).heading], ["work", "Practise"]);
    assert.deepEqual([job(used(Y)).kind, job(used(Y)).heading], ["work", "Check Alone"]);
  });
  test("a child who carries on is working, not done", () => {
    const more = { ...read(T), practise: [ok(3)] };
    assert.equal(job(more).kind, "work");
    assert.notEqual(plan(more)[0].title, "Done for Today");
  });
  test("a wobble still brings Fix the same day, before it is done", () => {
    assert.equal(job(used(T, { tries: 2 })).heading, "Fix");
    assert.equal(job({ ...used(T, { tries: 2 }), fix: [ok(7)] }).heading, "Done for Today");
  });
  test("work done on a day off ends the day too, and the plan agrees", () => {
    const prefs = { ...DEFAULT_PREFERENCES, days: [1] };
    assert.equal(job(read(T), { prefs }).heading, "Done for Today");
    const [first] = planWeek({ today: T, prefs, current, upNext: [upNext], records: { [current.id]: read(T) }, titles: TITLES });
    assert.equal(first.title, "Done for Today");
  });
  test("a school test today still comes first", () => assert.equal(job(read(T), { prefs: { ...DEFAULT_PREFERENCES, testOn: T } }).kind, "test"));
});

test("whatever comes next is called what the plan calls it", () => {
  for (const [step, record] of [["start", path.emptyRecord()], ["practise", read(Y)], ["check", used(Y)]])
    assert.equal(plan(record)[0].title, `Equivalent Fractions: ${sittingTitle(step)}`);
  assert.equal(sittingTitle("start"), "Starting Check and Lesson");
  assert.equal(sittingTitle("learn"), "Learn");
  assert.equal(sittingTitle("followup"), "Check Again");
});

describe("the public pages", () => {
  const all = CHAPTERS.flatMap((c) => c.skills.flatMap((s) => s.content?.questions ?? []));
  test("Try One Skill never carries a question from a check or a Starting Check", () => {
    const ids = TRY_SKILL.content.questions.map((q) => q.id);
    assert.equal(ids.length, 3);
    for (const id of ids) assert.equal(all.find((q) => q.id === id).step, "practise", id);
  });
  test("every Try question can be answered right with the boxes it is given", () => {
    for (const q of TRY_SKILL.content.questions) {
      assert.equal(markSample(q, q.answer).right, true, q.id);
      if (q.kind === "measure") assert.ok(isMeasured(q.answer), q.id);
    }
  });
  test("a right number with the wrong unit is told apart from a wrong number", () => {
    const q = { kind: "measure", answer: "26 cm" };
    assert.deepEqual(markSample(q, "26 cm²"), { right: false, reason: "unit" });
    assert.deepEqual(markSample(q, "27 cm"), { right: false });
    for (const same of ["26 cm", "26cm", "026 cm"]) assert.equal(markSample(q, same).right, true, same);
    for (const no of ["26", "", " cm", "cm"]) assert.equal(isMeasured(no), false, no);
  });
  test("the sample proof is the child's own record: four right answers, a week apart", () => {
    const p = sampleProof();
    assert.deepEqual([p.first.on, p.second.on, p.gap], ["2026-12-08", "2026-12-15", 7]);
    assert.equal(new Set([...p.first.items, ...p.second.items].map((i) => i.id)).size, 4);
    for (const i of [...p.first.items, ...p.second.items]) assert.ok(i.prompt && i.given && i.working);
  });
  test("the Buddy's example asks, and doesn't give the answer", () => {
    const e = buddyExample();
    assert.match(e.ask, /\?$/);
    assert.doesNotMatch(e.reply, /Multiply both numbers by 3|9\/15/);
  });
  test("every page in the menu exists, and none is listed twice", () => {
    for (const { href } of PUBLIC_PAGES) assert.ok(existsSync(new URL(`../../app/(public)${href}/page.tsx`, import.meta.url)), href);
    assert.equal(new Set(PUBLIC_PAGES.map((p) => p.href)).size, PUBLIC_PAGES.length);
  });
  test("How It Works counts the questions the path really holds", () => {
    const line = (s) => STEPS_FOR_PARENTS.find((x) => x.step === s).line;
    assert.equal(STEPS_FOR_PARENTS.length, 7);
    assert.match(line("practise"), /^Three questions/);
    assert.match(line("apply"), /^One question /);
    assert.match(line("followup"), /7 days later/);
  });
  test("a public page reads what the browser holds and never breaks on it", () => {
    for (const raw of [null, "", "{", "null", "[]", "7", '{"met":"yes","records":null}']) assert.deepEqual(parseKept(raw), { met: false, records: {} }, String(raw));
    assert.deepEqual(parseKept('{"met":true,"records":{"x":null,"y":7}}'), { met: true, records: {} });
  });
});
