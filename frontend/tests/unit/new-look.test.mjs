// The new look, 28 Dec 2026: the climb shows only what the record says, Today has
// a face for every kind of day, and fixed words name no board, class or subject.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import * as path from "../../.test-build/lib/path.mjs";
import { CLIMB_LABELS, CLIMB_LIGHT, climbOf } from "../../.test-build/lib/climb.mjs";
import { todayJob } from "../../.test-build/lib/today.mjs";
import { headingParts, weekRows, whereNow } from "../../.test-build/lib/todayView.mjs";
import { planWeek } from "../../.test-build/lib/week.mjs";
import { buddyReply } from "../../.test-build/lib/buddy.mjs";
import { BUDDY_EXAMPLE } from "../../.test-build/lib/publicPages.mjs";
import { TITLES } from "../../.test-build/lib/sample/course.mjs";
import { DEFAULT_PREFERENCES } from "../../.test-build/lib/sample/family.mjs";

const T = "2026-12-23"; // a Wednesday
const Y = "2026-12-22";
const current = { id: "equivalent-fractions", title: "Equivalent Fractions" };
const upNext = { id: "c2-s7", title: "Generate Equivalent Fractions" };
const ok = (id, on = Y, extra = {}) => ({ questionId: String(id), given: "A", right: true, tries: 1, helped: false, on, ...extra });
const wrong = (id, on = Y) => ok(id, on, { right: false });
const E = path.emptyRecord();
const begun = { ...E, start: [ok(1), ok(2)] };
const read = { ...begun, learnedOn: Y };
const practised = { ...read, practise: [ok(3), ok(4), ok(5)] };
const used = { ...practised, apply: [ok(6)] };
const wobbled = { ...practised, practise: [ok(3, Y, { tries: 2 }), ok(4), ok(5)], apply: [ok(6)] };
const checked = (on, a = ok) => ({ ...used, check: { openedOn: on, finishedOn: on, answers: [ok(7, on), a(8, on)] } });
const twice = (a = ok) => ({ ...checked("2026-12-10"), followup: { openedOn: Y, finishedOn: Y, answers: [ok(9), a(10)] } });
const CASES = {
  "nothing yet": [E, 0, true],
  "ready for the lesson": [begun, 1, true],
  "ready to practise": [read, 2, true],
  "ready to apply": [practised, 3, true],
  "a wobble to fix": [wobbled, 4, true],
  "ready for the check, nothing to fix": [used, 5, true],
  "the check is open": [{ ...used, check: { openedOn: T, answers: [ok(7, T)] } }, 5, true],
  "waiting for the second check": [checked(Y), 5, false],
  "the second check has opened": [checked("2026-12-10"), 6, true],
  "the check was not passed": [checked(Y, wrong), 5, true],
  "recovered, waiting for new questions": [{ ...checked(Y, wrong), recoveredOn: Y }, 5, true],
  "the second check was not passed": [twice(wrong), 6, true],
  mastered: [twice(), 6, false],
};
const job = (record, more = {}) => todayJob({ today: T, prefs: DEFAULT_PREFERENCES, stoppedOn: null, titles: TITLES, current, upNext, ...more, records: { [current.id]: record } });

describe("the climb", () => {
  for (const [name, [record, at, now]] of Object.entries(CASES))
    test(`${name}: the light is on step ${at + 1}${now ? "" : ", and nothing is asked for"}`, () => {
      const states = path.stepStates(record, T);
      const c = climbOf(states);
      assert.deepEqual([c.at, c.now], [at, now]);
      path.STEPS.forEach((s, i) => assert.equal(c.steps[i].lit, i <= at, s));
      // A lit step is one the record says was reached, and never one still to come.
      path.STEPS.forEach((s, i) => assert.equal(states[s] === "later", i > at, `${s} is ${states[s]}`));
    });
  test("a step that wasn't needed is not called done", () => {
    assert.equal(climbOf(path.stepStates(used, T)).said, "4 of 7 steps done. Fix was not needed. You are on Check Alone.");
    assert.equal(climbOf(path.stepStates(checked(Y), T)).said, "5 of 7 steps done. Fix was not needed.");
    assert.equal(climbOf(path.stepStates(E, T)).said, "0 of 7 steps done. You are on Starting Check.");
  });
  test("there is a picture, a light and a place for a name for every step", () => {
    assert.deepEqual([CLIMB_LABELS.length, CLIMB_LIGHT.length], [7, 7]);
    for (let i = 0; i < 7; i++) assert.ok(existsSync(new URL(`../../assets/look/climb-${i}.webp`, import.meta.url)), i);
  });
  test("the Buddy has a picture for each of its four faces", () => {
    for (const m of ["ready", "thinking", "proud", "waiting"]) assert.ok(existsSync(new URL(`../../assets/look/buddy-${m}.webp`, import.meta.url)), m);
  });
});

describe("Today's face for every kind of day", () => {
  const prefs = DEFAULT_PREFERENCES;
  const days = {
    work: [job(read), ["Practise", "Today"], "Today"],
    recover: [job(checked(Y, wrong)), ["Recovery Session", "Today"], "Today"],
    "check-open": [job(CASES["the check is open"][0]), ["Finish Your", "Check"], "Today"],
    test: [job(read, { prefs: { ...prefs, testOn: T } }), ["School Test", "Today"], "Next"],
    rest: [job(read, { prefs: { ...prefs, days: [1] } }), ["Rest", "Day"], "Next"],
    stopped: [job(read, { stoppedOn: T }), ["Done for", "Today"], "Next"],
    done: [job({ ...read, learnedOn: T }), ["Done for", "Today"], "Next"],
    "next-skill": [job(checked(Y)), ["On to the Next", "Skill"], "Next"],
    mastered: [job({ ...twice(), followup: { ...twice().followup, finishedOn: T } }), ["", "Mastered"], "Next"],
  };
  for (const [name, [j, heading, where]] of Object.entries(days))
    test(name, () => {
      if (!["recover", "mastered"].includes(name)) assert.equal(j.kind, name);
      assert.deepEqual(headingParts(j), heading);
      assert.equal(whereNow(j), where);
    });
  test("the week on the card is the plan's own, day by day", () => {
    const items = planWeek({ today: T, prefs, current, upNext: [upNext], records: { [current.id]: read }, titles: TITLES });
    const rows = weekRows(items, current.title, T);
    assert.equal(rows.length, 4);
    assert.deepEqual(rows[0], { day: "Today", what: "Practise and Apply", now: true });
    rows.slice(1).forEach((r, i) => {
      const item = items[i + 1];
      assert.ok(item.title.includes(r.what), `${r.what} in ${item.title}`);
      assert.doesNotMatch(r.day, /Today/);
      assert.equal(r.now, false);
    });
    assert.ok(rows.every((r) => !r.what.startsWith(current.title)), "this skill's name is already on the card");
  });
  test("work on another skill is named by that skill", () => {
    const rows = weekRows([{ day: T, skillId: "x", title: "Mixed Numbers: Check Again", why: "", kind: "check" }], current.title, T);
    assert.equal(rows[0].what, "Mixed Numbers: Check Again");
    const work = weekRows([{ day: T, skillId: "x", title: "Mixed Numbers: Practise and Apply", why: "", kind: "work" }], current.title, T);
    assert.equal(work[0].what, "Mixed Numbers");
  });
});

describe("words that stay true when a board, a class or a subject is added", () => {
  const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1").replace(/^import .*$/gm, "");
  const PAGES = ["app/layout.tsx", "app/(public)/page.tsx", "app/(public)/layout.tsx", "app/(app)/(child)/today/page.tsx", "components/public/PublicHeader.tsx", "components/public/PublicFooter.tsx", "components/public/BuddyExample.tsx", "components/public/StartButtons.tsx", "components/public/join/SignIn.tsx", "components/shell/ChildShell.tsx", "components/path/Climb.tsx", "lib/publicPages.ts", "lib/brand.ts", "lib/climb.ts", "lib/todayView.ts", "lib/today.ts", "lib/copy.ts"];
  for (const f of PAGES) test(f, () => assert.doesNotMatch(read(f), /\b(?:Maths?(?!\.[a-z])|Mathematics|CBSE|ICSE|Class \d+|fractions?|perimeter|sums?)\b/i));
  test("in a check only help with the questions closes, and the child is never told all help is", () => {
    for (const f of ["lib/copy.ts", "lib/today.ts"]) assert.doesNotMatch(read(f), /\b(?:all|every) help\b|\bhelp (?:is|stays) closed/i, f);
  });
  test("no question is asked on the front page or at sign-in", () => {
    for (const f of ["app/(public)/page.tsx", "components/public/join/SignIn.tsx"]) assert.doesNotMatch(read(f), /sampleProof|SampleProof|buddyExample|<Maths|DINNER_QUESTION|TryRunner/, f);
  });
  test("the front page tells the truth about the dinner question and about joining", () => {
    const home = read("app/(public)/page.tsx");
    assert.match(home, /The answer goes to your email/);
    assert.match(read("components/public/StartButtons.tsx"), /you choose the board and class, and see at once if they are open/);
  });
  test("what the Buddy says on the front page is what it says to a child", () => {
    for (const [language, { child, buddy }] of Object.entries(BUDDY_EXAMPLE)) {
      const said = new Set();
      const recent = [];
      for (let i = 0; i < 12; i++) {
        const r = buddyReply(child, { language, mode: "open", name: "Anaya", recent: [...recent], question: null, lastMaths: null });
        said.add(r.text);
        recent.push(r.id);
      }
      assert.ok(said.has(buddy), `${language}: ${[...said].join(" | ")}`);
    }
  });
});
