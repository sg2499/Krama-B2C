import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { emptyRecord, finishedToday, followUpOpensOn, nextFor, openCheck, passedCheck, statusOf, stepStates, STEP_SIZE, STEPS } from "../../.test-build/lib/path.mjs";

const T = "2026-12-23";
const ok = (id, on = T) => ({ questionId: id, given: "A", right: true, tries: 1, helped: false, on });
const no = (id, on = T) => ({ ...ok(id, on), right: false });
const upTo = (step, extra = {}) => {
  const r = emptyRecord();
  const at = STEPS.indexOf(step);
  if (at > 0) r.start = [ok(1), no(2)];
  if (at > 1) r.learnedOn = T;
  if (at > 2) r.practise = [ok(3), ok(4), ok(5)];
  if (at > 3) r.apply = [ok(6)];
  if (at > 5) r.check = { openedOn: T, finishedOn: T, answers: [ok(8), ok(9)] };
  return { ...r, ...extra };
};

describe("the order of the steps", () => {
  test("a new skill begins with the Starting Check", () => assert.deepEqual(nextFor(emptyRecord(), T), { kind: "step", step: "start" }));
  test("each step leads to the next", () => {
    for (const step of ["learn", "practise", "apply"]) assert.equal(nextFor(upTo(step), T).step, step);
  });
  test("Fix is skipped when practice showed no gap", () => {
    const r = upTo("check");
    assert.equal(nextFor(r, T).step, "check");
    assert.equal(stepStates(r, T).fix, "skipped");
  });
  test("a second try, or help, opens Fix", () => {
    assert.equal(nextFor(upTo("check", { apply: [{ ...ok(6), tries: 2 }] }), T).step, "fix");
    assert.equal(nextFor(upTo("check", { apply: [{ ...ok(6), helped: true }] }), T).step, "fix");
  });
});

describe("the two checks", () => {
  test("the second check waits seven days", () => {
    const r = upTo("followup");
    assert.equal(followUpOpensOn(r), "2026-12-30");
    assert.deepEqual(nextFor(r, "2026-12-29"), { kind: "wait", opensOn: "2026-12-30" });
    assert.equal(nextFor(r, "2026-12-30").step, "followup");
    assert.equal(statusOf(r, T), "proved-once");
    assert.equal(statusOf(r, "2027-01-02"), "ready-again");
  });
  test("one wrong answer in the first check is not a pass", () => {
    const r = upTo("followup", { check: { openedOn: T, finishedOn: T, answers: [ok(8), no(9)] } });
    assert.equal(passedCheck(r), false);
    assert.equal(nextFor(r, T).kind, "recover");
    assert.equal(statusOf(r, T), "not-yet");
    assert.equal(nextFor({ ...r, recoveredOn: T }, T).kind, "fresh-check");
  });
  test("an answer given with help never proves a skill", () => {
    const r = upTo("followup", { check: { openedOn: T, finishedOn: T, answers: [ok(8), { ...ok(9), helped: true }] } });
    assert.equal(passedCheck(r), false);
  });
  test("Mastered needs both checks right", () => {
    const both = { openedOn: "2026-12-30", finishedOn: "2026-12-30", answers: [ok(10), ok(11)] };
    assert.equal(statusOf(upTo("followup", { followup: both }), "2026-12-30"), "mastered");
    assert.equal(statusOf(upTo("followup", { followup: { ...both, answers: [ok(10), no(11)] } }), "2026-12-30"), "not-yet");
  });
  test("an unfinished second check is not a result", () => {
    const r = upTo("followup", { followup: { openedOn: "2026-12-30", answers: [ok(10)] } });
    assert.equal(nextFor(r, "2026-12-30").step, "followup");
  });
});

describe("help closes while a check is open", () => {
  test("open from the first question to the last answer", () => {
    const r = upTo("check");
    assert.equal(openCheck({ a: r }), null);
    assert.deepEqual(openCheck({ a: { ...r, check: { openedOn: T, answers: [ok(8)] } } }), { skillId: "a", step: "check" });
    assert.equal(openCheck({ a: { ...r, check: { openedOn: T, finishedOn: T, answers: [ok(8), ok(9)] } } }), null);
  });
  test("a check open in one skill is found among many", () => {
    const open = upTo("followup", { followup: { openedOn: T, answers: [] } });
    assert.deepEqual(openCheck({ a: upTo("learn"), b: open }), { skillId: "b", step: "followup" });
  });
});

test("eleven questions make a full path", () => assert.equal(Object.values(STEP_SIZE).reduce((a, b) => a + b), 11));

test("a day is finished only when its job is", () => {
  assert.equal(finishedToday(upTo("followup"), T), true);
  assert.equal(finishedToday(upTo("followup"), "2026-12-24"), false);
  // The lesson ends the first sitting: done that day, and work again the next.
  assert.equal(finishedToday(upTo("practise"), T), true);
  assert.equal(finishedToday(upTo("practise"), "2026-12-24"), false);
  assert.equal(finishedToday(upTo("apply"), T), false);
});
