// What a child's screens keep so that Krama can look into it: the day of each
// message, and each question a child has said looks wrong. Krama Control reads
// both, and the child's screens never write anything of Krama's.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { beginAgain, freshState, meet, named, openState, report } from "../../.test-build/lib/home.mjs";
import { explainTo, sayTo } from "../../.test-build/lib/talk.mjs";
import { BUDDY_FACTS, WE_KEEP } from "../../.test-build/lib/weKeep.mjs";
import { readFileSync } from "node:fs";
import { DEFAULT_PREFERENCES } from "../../.test-build/lib/sample/family.mjs";

const T = "2026-12-23";
const joined = meet(freshState("on"), DEFAULT_PREFERENCES);

describe("what is kept for Krama to read", () => {
  test("each message has the day it was written", () => {
    const talked = sayTo(joined, "hello", T);
    assert.deepEqual(talked.chat.map((line) => line.on), [T, T]);
    const told = explainTo(talked, "equivalent-fractions", "multiply both numbers", "2026-12-24").keep(talked);
    assert.deepEqual(told.chat.map((line) => line.on), [T, T, "2026-12-24", "2026-12-24"]);
  });
  test("a question a child disputes is kept once, with the reason and the day", () => {
    const once = report(joined, "P5-FRAC-03", "My Answer Is Right", "B", T);
    assert.deepEqual(once.reports, [{ questionId: "P5-FRAC-03", reason: "My Answer Is Right", given: "B", on: T }]);
    assert.equal(report(once, "P5-FRAC-03", "Something Else", "A", "2026-12-25"), once);
    assert.equal(report(once, "P5-FRAC-04", "Something Else", null, T).reports.length, 2);
  });
  test("an older record still opens, with nothing disputed", () => {
    const { reports, run, ...older } = joined;
    assert.deepEqual([reports, run], [[], ""]);
    assert.deepEqual(openState(JSON.stringify(older)), joined);
  });
  test("starting over is a new run, so Krama never takes a new message for an old one", () => {
    const again = beginAgain(sayTo(report(joined, "P5-FRAC-03", "Something Else", null, T), "hello", T));
    assert.deepEqual([again.chat, again.reports], [[], []]);
    assert.match(again.run, /^[0-9a-f]{16}$/);
    assert.notEqual(beginAgain(again).run, again.run);
  });
  test("so is a record that was lost or could not be read, and a run once named keeps its name", () => {
    for (const raw of [null, "{", undefined]) assert.notEqual(named(openState(raw)).run, named(openState(raw)).run);
    const s = named(joined);
    assert.equal(named(openState(JSON.stringify(s))).run, s.run);
    assert.match(readFileSync(new URL("../../lib/store.tsx", import.meta.url), "utf8"), /const state = named\(openState\(raw, answer\)\);/);
  });
});

describe("a parent is told what Krama Control really shows", () => {
  const page = (name) => readFileSync(new URL(`../../app/(public)/${name}/page.tsx`, import.meta.url), "utf8");
  test("when someone at Krama reads a message: a flag, or a child who may be in danger", () => {
    assert.match(BUDDY_FACTS.join(" "), /reads what is flagged or shows danger/);
    assert.match(page("safety"), /flagged, or when a child may be in danger/);
    assert.match(page("safety"), /name stays hidden until they write down why/);
  });
  test("a reported question is on the list of what is kept", () => {
    assert.ok(WE_KEEP.some((k) => /questions your child reports/.test(k.what)));
    assert.match(page("privacy"), /questions reported/);
  });
});
