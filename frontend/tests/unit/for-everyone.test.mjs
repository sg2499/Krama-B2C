// The Buddy, turned off by Krama for everyone. It lives in Krama's own record;
// the parent's answer is never touched, and one question decides for every
// screen and every message. Krama's value here always comes from doing what an
// admin does, never from a word typed into the test.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, sep } from "node:path";
import * as R from "../../.test-build/lib/control/record.mjs";
import { buddyForEveryone } from "../../.test-build/lib/forEveryone.mjs";
import { helplines } from "../../.test-build/lib/buddy.mjs";
import { beginAgain, freshState, helloDue, helloFirst, helloWaits, meet, meetBuddy, openState, setBuddy } from "../../.test-build/lib/home.mjs";
import { DEFAULT_PREFERENCES } from "../../.test-build/lib/sample/family.mjs";
import { buddyNow, buddyTab, explainTo, hasBuddy, inDanger, sayTo } from "../../.test-build/lib/talk.mjs";

const T = "2026-12-23";
const SKILL = "equivalent-fractions";
const WHY = "It gave a wrong answer to many";
const none = R.freshControl();
const says = (c) => buddyForEveryone(JSON.stringify(c));
const turnedOff = R.switchBuddy(none, "off", WHY, T);
const backOn = R.switchBuddy(turnedOff, "on", "The fault is put right", T);
const ON = buddyForEveryone(null);
const OFF = says(turnedOff);
const joined = (choice, heard = true) => meet(freshState(choice), DEFAULT_PREFERENCES, heard);
const inCheck = (s) => ({ ...s, records: { ...s.records, [SKILL]: { start: [], practise: [], apply: [], fix: [], learnedOn: T, check: { openedOn: T, answers: [] } } } });

describe("Krama's switch", () => {
  test("on until Krama turns it off, and on again after", () => assert.deepEqual([ON, says(none), OFF, says(backOn)], ["on", "on", "off", "on"]));
  test("it needs a reason, both ways", () => {
    for (const bad of ["", "  ", "......", "ok"]) assert.ok(R.switchBuddy(none, "off", bad, T) === none && R.switchBuddy(turnedOff, "on", bad, T) === turnedOff, bad);
  });
  test("a second tab can't turn it off twice, and nothing is written for no change", () => assert.ok(R.switchBuddy(turnedOff, "off", WHY, T) === turnedOff && R.switchBuddy(none, "on", WHY, T) === none));
  test("each turn is in the history with before and after, and only a reason turns it back, never Undo", () => {
    assert.deepEqual(backOn.entries.map((e) => [e.what, e.before, e.after, e.who]), [["switch-buddy", "On", "Off", "Krama Admin"], ["switch-buddy", "Off", "On", "Krama Admin"]]);
    for (const e of backOn.entries) assert.ok(!R.canUndo(backOn, e) && R.undo(backOn, e.id, T) === backOn);
    assert.equal(R.undo(turnedOff, 1, T), turnedOff);
  });
  test("it fails to off: a record that can't be read, a browser that won't say, a word that is neither", () => {
    for (const raw of [undefined, "", "{", "null", "7", "[]", "{}", '{"entries":7}', '{"entries":[{"id":1}]}']) assert.equal(buddyForEveryone(raw), "off", String(raw));
    const odd = { entries: [{ ...turnedOff.entries[0], after: "Maybe" }] };
    assert.equal(says(odd), "off");
  });
  test("what Krama reads and what a child's screens read is one answer", () => {
    for (const c of [none, turnedOff, backOn]) assert.equal(R.buddySwitch(c).choice, says(c));
    assert.equal(R.buddySwitch(turnedOff).entry.reason, WHY);
  });
  test("other work in the record never changes it", () => {
    const busy = R.judgeReply(R.sendCode(turnedOff, "f10", "a•••••@example.com", WHY, T), "r-1", R.REPLY_RIGHT, "", T);
    assert.equal(says(R.undo(busy, 3, T)), "off");
  });
  test("starting Control over never turns the Buddy back on by itself", () => {
    const again = R.startAgain(turnedOff, T);
    assert.deepEqual([says(again), again.entries.length, again.entries[0].id, again.entries[0].reason], ["off", 1, 1, WHY]);
    assert.deepEqual(R.startAgain(backOn, T), none);
    const lost = R.startAgain(null, T);
    assert.deepEqual([says(lost), lost.entries.length], ["off", 1]);
    assert.match(lost.entries[0].reason, /could not be read/);
    assert.equal(says(R.switchBuddy(lost, "on", WHY, T)), "on");
  });
  test("there is no switch for one child: nothing about the Buddy can be done to a family", () => {
    for (const e of [...turnedOff.entries, ...backOn.entries]) assert.equal(e.about, "buddy");
    assert.equal(R.switchBuddy.length, 4, "a list, a choice, a reason and a day: no family");
  });
});

describe("one question for every screen and message", () => {
  const talked = sayTo(joined("on"), "hello", T, ON);
  test("only a plain yes from Krama lets the Buddy in", () => {
    assert.ok(hasBuddy(joined("on"), ON));
    for (const krama of [OFF, undefined, null, "", "On", true, {}]) assert.equal(hasBuddy(joined("on"), krama), false, String(krama));
  });
  test("what stands in the way is said in one word", () => {
    assert.deepEqual(
      [[joined("on"), ON], [joined("on"), OFF], [joined("off"), ON], [joined("off"), OFF], [setBuddy(joined("off"), "on"), ON], [setBuddy(joined("off"), "on"), OFF]].map(([s, k]) => buddyNow(s, k)),
      ["with", "krama-off", "parent-off", "krama-off", "not-met", "krama-off"],
    );
  });
  test("a parent can't override it, whatever they answer", () => {
    for (const s of [talked, setBuddy(talked, "off"), setBuddy(setBuddy(talked, "off"), "on")]) assert.equal(hasBuddy(s, OFF), false);
  });
  test("nothing is said and nothing is kept", () => {
    for (const text of ["hello", "what is 3/4", "my uncle hits me"]) assert.equal(sayTo(talked, text, T, OFF), talked, text);
    const told = explainTo(talked, SKILL, "I multiply both", T, OFF);
    assert.equal(told.said, "");
    assert.equal(told.keep(talked, ON), talked);
  });
  test("an explanation begun while it was on, and kept after it went off, is not kept", () => {
    const begun = explainTo(talked, SKILL, "I multiply both", T, ON);
    assert.equal(begun.keep(talked, OFF), talked);
    assert.notEqual(begun.keep(talked, ON), talked);
  });
  test("each family is back to its own answer, with no second hello", () => {
    const yes = JSON.stringify(talked);
    assert.ok(hasBuddy(talked, OFF) === false && hasBuddy(talked, says(backOn)));
    assert.equal(helloDue(talked, says(backOn)), false);
    assert.equal(hasBuddy(setBuddy(talked, "off"), says(backOn)), false);
    assert.equal(JSON.stringify(talked), yes, "her record was never touched");
  });
  test("a child who had it keeps the tab, to find out why; one whose parent said no never had one", () => {
    assert.ok(buddyTab(talked) && !buddyTab(setBuddy(talked, "off")) && !buddyTab(setBuddy(joined("off"), "on")));
  });
});

describe("the hello", () => {
  test("is never made while Krama has it off, and comes when it is on again", () => {
    const s = setBuddy(joined("off"), "on");
    for (const path of ["/today", "/buddy", "/welcome"]) assert.deepEqual([helloFirst(s, path, OFF), helloFirst(s, path, says(backOn))], [false, true], path);
    assert.deepEqual([helloWaits(inCheck(s), OFF), helloWaits(inCheck(s), ON)], [false, true]);
  });
  test("a child who joined while it was off meets it properly later", () => {
    const s = joined("on", false);
    assert.deepEqual([s.met, s.metBuddy, buddyNow(s, OFF), helloDue(s, ON)], [true, false, "krama-off", true]);
    assert.ok(hasBuddy(meetBuddy(s, true), ON));
  });
  test("met means it was heard: turned on in the middle of the first screens, it still has to say hello", () => {
    assert.equal(joined("on", false).metBuddy, false);
    assert.equal(meetBuddy(setBuddy(joined("off"), "on"), false).metBuddy, false);
    for (const heard of [undefined, null, "yes"]) assert.equal(meet(freshState("on"), DEFAULT_PREFERENCES, heard).metBuddy, false, String(heard));
  });
  test("starting the outline over leaves Krama's switch as it is", () => assert.equal(hasBuddy(meet(beginAgain(sayTo(joined("on"), "hello", T, ON)), DEFAULT_PREFERENCES, true), OFF), false));
});

describe("a day a child has said they are being hurt", () => {
  const cried = ["hello", "my uncle hits me"].reduce((s, m) => sayTo(s, m, T, ON), joined("on"));
  test("off keeps what was said, the day's danger, and both numbers", () => {
    assert.equal(sayTo(cried, "ok", T, OFF), cried);
    assert.ok(inDanger(cried, T));
    assert.deepEqual(helplines(cried.chat, inDanger(cried, T)), ["1098", "112"]);
  });
  test("on again the same day it is still with the child, not back to jokes and sums", () => {
    const after = sayTo(cried, "tell me a joke", T, says(backOn));
    const before = sayTo(cried, "tell me a joke", T, ON);
    assert.deepEqual(after, before, "exactly as if it had never been away");
    assert.deepEqual([after.chat.at(-1).tone, after.dangerOn], ["care", T]);
    assert.deepEqual(helplines(after.chat, inDanger(after, T)), ["1098", "112"]);
  });
});

describe("the screens", () => {
  const code = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
  test("a message is sent with Krama's switch read at that moment, not the one on the screen", () => {
    assert.match(code("lib/store.tsx"), /sayTo\(s, text, today, kramaNow\(\)\)/);
    assert.match(code("lib/store.tsx"), /keep\(s, kramaNow\(\)\)/);
  });
  test("a page brought back by the Back button asks again", () => {
    for (const f of ["lib/store.tsx", "components/control/ControlStore.tsx"]) assert.match(code(f), /addEventListener\("pageshow"/, f);
  });
  test("only the two places that show the parent's own answer read it; every other screen asks the one question", () => {
    const root = new URL("../../", import.meta.url);
    const files = ["app", "components"].flatMap((dir) => readdirSync(new URL(dir, root), { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && /\.tsx?$/.test(e.name)).map((e) => join(e.parentPath, e.name).split(sep).join("/").split("/frontend/").at(-1)));
    assert.ok(files.length > 80);
    const reads = files.filter((f) => /\{[^{}]*\bbuddy\b[^{}]*\}\s*=\s*useHome\(\)|useHome\(\)\.buddy\b/.test(code(f))).sort();
    assert.deepEqual(reads, ["app/(app)/(child)/account/BuddySwitch.tsx", "app/(app)/(child)/account/page.tsx"]);
    assert.deepEqual(files.filter((f) => /\bmetBuddy\b/.test(code(f))), ["app/(app)/(child)/account/BuddySwitch.tsx"]);
    for (const f of ["app/(app)/welcome/page.tsx", "app/(app)/(child)/buddy/page.tsx", "app/(app)/(child)/account/page.tsx", "app/(app)/(child)/account/BuddySwitch.tsx", "components/shell/ChildShell.tsx"]) assert.match(code(f), /buddyNow|buddyTab/, f);
  });
  test("while Krama has it off, no page says a parent can turn it on", () => {
    assert.match(code("app/(app)/(child)/buddy/page.tsx"), /Krama has turned the Buddy off for now\./);
    assert.match(code("app/(app)/(child)/account/page.tsx"), /Krama has turned the Buddy off for now\./);
  });
  test("the parent was told that Krama can do this", () => {
    assert.match(code("app/(public)/safety/page.tsx"), /Krama can turn it off for everyone\. Your own answer stays as you gave it\./);
    for (const f of ["app/(public)/help/page.tsx", "components/public/join/Ready.tsx"]) assert.doesNotMatch(code(f), /turn(?:ing)? (?:it|the Buddy) (?:off or )?on\b/, f);
  });
});
