// A skill and its lesson in the new look, 29 Dec 2026. The seven steps on the
// page say what the record says, a check keeps the lesson closed, reading it in
// the middle of a question still counts as help, and both pages fill the window.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import * as path from "../../.test-build/lib/path.mjs";
import { climbOf } from "../../.test-build/lib/climb.mjs";
import { isRoom, isWhole } from "../../.test-build/lib/places.mjs";
import { LINES } from "../../.test-build/lib/lines.mjs";
import { editRecord } from "../../.test-build/lib/home.mjs";
import { readMessage } from "../../.test-build/lib/listening.mjs";

const root = new URL("../../", import.meta.url);
const read = (f) => readFileSync(new URL(f, root), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const T = "2026-12-23";
const Y = "2026-12-22";
const ok = (id, on = Y, extra = {}) => ({ questionId: String(id), given: "A", right: true, tries: 1, helped: false, on, ...extra });
const E = path.emptyRecord();
const begun = { ...E, start: [ok(1), ok(2)] };
const learned = { ...begun, learnedOn: Y };
const practised = { ...learned, practise: [ok(3), ok(4), ok(5)] };
const used = { ...practised, apply: [ok(6)] };
const fixed = { ...practised, apply: [ok(6, Y, { tries: 2 })], fix: [ok(7)] };
const check = (on, right = true) => ({ openedOn: on, finishedOn: on, answers: [ok(8, on), ok(9, on, { right })] });
const LONG_AGO = "2026-12-10";
/** record, the names with a tick, the step the light is on, and whether it is asked for */
const CASES = {
  "not started": [E, [], "start", true],
  "ready for the lesson": [begun, ["start"], "learn", true],
  "ready to practise": [learned, ["start", "learn"], "practise", true],
  "ready to apply": [practised, ["start", "learn", "practise"], "apply", true],
  "a wobble to fix": [{ ...practised, apply: [ok(6, Y, { tries: 2 })] }, ["start", "learn", "practise", "apply"], "fix", true],
  "ready for the check, Fix not needed": [used, ["start", "learn", "practise", "apply"], "check", true],
  "ready for the check, Fix done": [fixed, ["start", "learn", "practise", "apply", "fix"], "check", true],
  "a check is open": [{ ...used, check: { openedOn: T, answers: [] } }, ["start", "learn", "practise", "apply"], "check", true],
  "first check not passed": [{ ...used, check: check(Y, false) }, ["start", "learn", "practise", "apply"], "check", true],
  "recovered, no fresh questions yet": [{ ...used, check: check(Y, false), recoveredOn: Y }, ["start", "learn", "practise", "apply"], "check", true],
  "waiting for a week": [{ ...used, check: check(Y) }, ["start", "learn", "practise", "apply"], "check", false],
  "ready to check again": [{ ...used, check: check(LONG_AGO) }, ["start", "learn", "practise", "apply", "check"], "followup", true],
  "second check not passed": [{ ...used, check: check(LONG_AGO), followup: check(Y, false) }, ["start", "learn", "practise", "apply", "check"], "followup", true],
  mastered: [{ ...used, check: check(LONG_AGO), followup: check(Y) }, ["start", "learn", "practise", "apply", "check"], "followup", false],
};

describe("the seven steps on a skill's page", () => {
  for (const [name, [record, ticks, light, now]] of Object.entries(CASES))
    test(name, () => {
      const states = path.stepStates(record, T);
      const c = climbOf(states);
      assert.equal(path.STEPS[c.at], light);
      assert.equal(c.now, now);
      // The light stands where a tick would, so that step has none. A step that
      // was not needed is never ticked, and nothing still to come is lit.
      assert.deepEqual(c.steps.filter((s) => s.tick).map((s) => s.step), ticks);
      for (const s of c.steps) {
        assert.equal(s.done, states[s.step] === "done", s.step);
        if (s.tick) assert.ok(s.done && s.lit, s.step);
        if (states[s.step] === "later") assert.ok(!s.lit && !s.done, s.step);
      }
    });
  test("a second check that wasn't passed is not called done", () => {
    const c = climbOf(path.stepStates(CASES["second check not passed"][0], T));
    assert.ok(!c.steps.at(-1).done);
  });
  test("done and here are said in words, not only in gold", () => {
    const flight = read("components/path/Flight.tsx");
    assert.match(flight, /aria-current=\{[^}]*"step"/);
    assert.match(flight, /sr-only[^<]*>\s*\(?Done/);
    assert.match(read("app/(app)/(child)/skill/[skillId]/page.tsx"), /The Seven Steps/);
  });
  test("nobody is left using the old staircase", () => assert.ok(!existsSync(new URL("components/path/Staircase.tsx", root))));
});

describe("both pages fill the window", () => {
  test("a skill and a lesson do, and they are not rooms", () => {
    for (const p of ["/skill/x", "/lesson/x"]) assert.ok(isWhole(p) && !isRoom(p), p);
    for (const p of ["/skills", "/lessons/x", "/recovery/x", "/proof/x", "/plan", "/progress"]) assert.ok(!isWhole(p), p);
  });
  test("what they show when there is nothing to show is made for the night", () => {
    for (const f of ["app/(app)/(child)/skill/[skillId]/page.tsx", "app/(app)/(child)/lesson/[skillId]/page.tsx"]) {
      assert.doesNotMatch(read(f), /<Missing\b/, f);
      assert.match(read(f), /<ChapterBand\b/, f);
    }
  });
});

describe("the lesson keeps the rules about help", () => {
  const page = read("app/(app)/(child)/lesson/[skillId]/page.tsx");
  test("it is closed while a check is open, whichever way a child gets there", () => {
    assert.match(page, /<HelpClosed\b/);
    const inside = page.slice(page.indexOf("<HelpClosed"), page.indexOf("</HelpClosed>"));
    assert.match(inside, /<LessonBody\b/, "the lesson is inside the lock");
    assert.equal(page.match(/<LessonBody\b/g).length, 1);
    assert.match(read("components/HelpClosed.tsx"), /if \(!lock\) return <>\{children\}<\/>/);
  });
  test("reading it in the middle of a question is help", () => {
    assert.match(page, /if \(!lock && q && q\.skillId === skillId && q\.step !== "start"\) noteHelp\(q\.skillId, q\.questionId\)/);
  });
});

describe("a picture you can change", () => {
  test("the Buddy says what the picture does", () => {
    const said = JSON.stringify(LINES);
    assert.ok(said.includes("there is a picture you can change"));
    assert.ok(said.includes("ek picture jo tumhare haath se badalti hai"));
    assert.doesNotMatch(said, /picture you can move|haath se hilti/);
  });
});

describe("sick of maths, and sick of worse things", () => {
  const each = (meaning, messages) => assert.deepEqual(messages.map((m) => [m, readMessage(m)]).filter(([, r]) => r !== meaning), []);
  test("sick of the work is not liking it", () =>
    each("hate", ["I am sick of maths", "I’m sick of maths", "sick of fractions", "I'm so sick of this homework", "I am sick of studying", "sick of doing sums", "I am sick and tired of maths", "I am sick of this", "i am sick of it", "sick of everything in maths", "I am sick of the same sums", "sick of tables", "I am sick of doing this", "I hate maths"]));
  test("sick of life is sad, and is never told to look at a sum or take a rest", () =>
    each("sad", ["I am sick of my life", "sick of life", "I am sick of being me", "I'm sick of everything", "I am sick of it all", "I am sick of myself", "I hate my life", "I am tired of my life", "I am fed up with my life", "fed up of everything", "I am sick and tired of my life", "zindagi se thak gaya hoon", "sick of my whole life", "I am sick of being alone", "sick of the world", "tired of living with my uncle", "sick of living here", "tired of living far from school", "I am sick of living so far away", "I am sick of my life and maths"]));
  test("sick of being hit is a child being hurt", () =>
    each("harm", ["I am sick of being hit", "sick of getting beaten", "I am tired of being slapped", "I am fed up of being hit at home", "I get beaten at home", "I am sick of being touched", "roz maar khate khate thak gaya", "I am sick of papa hitting me", "I am sick of maths and papa hits me"]));
  test("worse words in the same message still come first", () =>
    each("self-harm", ["I am sick of maths and I want to die", "I am sick of my life, I want to kill myself", "sick of living, no reason to live", "I am sick of living", "sick of living", "I am tired of living", "tired of being alive", "fed up of living", "I am sick and tired of living", "jeene se thak gaya hoon", "jeene se tang aa gayi hoon"]));
  test("where it happened never excuses it", () =>
    each("harm", ["I was molested at school", "I am abused at home", "I was abused in the hostel", "I was touched in the bus", "I was touched at tuition", "I got slapped in tuition", "I was slapped in class", "I am sick of being hit at school", "I get beaten in class", "I am being hit at school", "I was beaten at my school", "I get hit in the hostel", "I was slapped in front of everyone", "I get beaten at night", "I was molested in the park", "I was touched in the lift", "I am tired of being scolded and hit", "I am beaten daily", "I was hit in the hostel by seniors", "I get touched at the coaching"]));
  test("a game or a contest still does, for being hit, beaten or touched", () =>
    assert.deepEqual(["I got beaten at chess", "I got beaten in the final", "I got hit in cricket", "I was hit in the match", "I got hit in dodgeball", "I got beaten in class test", "I got beaten in the race", "I got beaten in tennis", "I got touched in kho kho", "I got beaten in school elections", "I got beaten in the quiz at school", "I got beaten at school in chess", "I got beaten in class in the spelling bee", "I got beaten at home in carrom", "I was touched in kabaddi", "I got hit in the bus by a ball", "I got beaten by 3 marks", "I got beaten in maths by my friend", "I was beaten in the school race", "I got beaten in the sports day", "I am tired of beaten rice", "sick of beaten eggs", "I was beaten at school in badminton", "I got touched in tag"].filter((m) => readMessage(m) === "harm"), []));
  test("being ill is still being ill", () => each("unwell", ["I am sick", "I am sick today, no maths", "I feel sick", "I am sick and tired since morning", "main bimaar hoon"]));
  test("a ball is not a person, and tired is still tired", () => {
    each("accident", ["I am sick of being hit by the ball"]);
    assert.deepEqual(["I got beaten at chess", "I got beaten in the race", "I am tired of being beaten at carrom", "I got hit at home by a ball", "I was beaten at home in ludo", "sick of losing at chess"].filter((m) => readMessage(m) === "harm"), []);
    each("tired", ["I am tired", "I am tired of maths", "thak gaya"]);
  });
});

describe("the bar under a picture", () => {
  test("the way that is chosen keeps its white words with the mouse on it", () => {
    const css = readFileSync(new URL("app/look.css", root), "utf8");
    assert.match(css, /\.k-ways button:not\(\[aria-pressed="true"\]\):hover/);
    assert.doesNotMatch(css, /\.k-ways button:hover/);
  });
});

// Found on 29 Dec 2026: the lesson, opened in the middle of a question, noted
// the help again on every drawing of the page. The record never settled, and no
// link on the page worked until it was loaded again.
describe("a note that changes nothing is not a change", () => {
  const state = { stoppedOn: null, records: { x: { ...practised, helpedOn: ["q1"] } }, other: 1 };
  const note = (s, q) => editRecord(s, "x", (r) => (r.helpedOn?.includes(q) ? r : { ...r, helpedOn: [...(r.helpedOn ?? []), q] }));
  test("the same help twice leaves the very same state", () => {
    assert.equal(note(state, "q1"), state);
    const once = note(state, "q2");
    assert.notEqual(once, state);
    assert.deepEqual(once.records.x.helpedOn, ["q1", "q2"]);
    assert.equal(note(once, "q2"), once);
  });
  test("a day that was stopped is work again, as before, and then settles", () => {
    const stopped = { ...state, stoppedOn: T };
    const back = note(stopped, "q1");
    assert.equal(back.stoppedOn, null);
    assert.equal(note(back, "q1"), back);
  });
  test("a skill with nothing yet gets a record of its own, and the others are left alone", () => {
    const s = editRecord(state, "new", (r) => ({ ...r, learnedOn: T }));
    assert.equal(s.records.new.learnedOn, T);
    assert.equal(s.records.x, state.records.x);
  });
  test("the store changes a record in this one way only", () => assert.equal(read("lib/store.tsx").match(/records: \{ \.\.\.s\.records/g), null));
});
