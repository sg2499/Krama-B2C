// The Plan, the Sunday Page and a Recovery Session in the new look, 29 Dec 2026.
// A headline never says more than was proved, two pages never name what comes
// next differently, and a Recovery Session can always be finished.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import * as path from "../../.test-build/lib/path.mjs";
import { addDays, formatDays } from "../../.test-build/lib/dates.mjs";
import { checkDays, planWeek, sundayPage } from "../../.test-build/lib/week.mjs";
import { todayJob } from "../../.test-build/lib/today.mjs";
import { comesNext, notYetLine, planDays, provedLine, shareText, weekHeadline } from "../../.test-build/lib/weekView.mjs";
import { endOf, smallQuestions } from "../../.test-build/lib/recovery.mjs";
import { TITLES } from "../../.test-build/lib/sample/course.mjs";
import { DEFAULT_PREFERENCES } from "../../.test-build/lib/sample/family.mjs";

const root = new URL("../../", import.meta.url);
const read = (f) => readFileSync(new URL(f, root), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const T = "2026-12-23"; // a Wednesday
const ok = (id, on, extra = {}) => ({ questionId: String(id), given: "A", right: true, tries: 1, helped: false, on, ...extra });
const E = path.emptyRecord();
const used = (on) => ({ ...E, start: [ok(1, on), ok(2, on)], learnedOn: on, practise: [ok(3, on), ok(4, on), ok(5, on)], apply: [ok(6, on)] });
const check = (on, right = true) => ({ openedOn: on, finishedOn: on, answers: [ok(8, on), ok(9, on, { right })] });
const current = { id: "equivalent-fractions", title: TITLES["equivalent-fractions"] };
const upNext = [{ id: "c2-s7", title: TITLES["c2-s7"] }];
const plan = (records = {}, over = {}) => planWeek({ today: T, current, upNext, records, titles: TITLES, ...over, prefs: { ...DEFAULT_PREFERENCES, ...over.prefs } });

const checksOf = (records, over = {}) => checkDays({ records, today: T, testOn: over.prefs?.testOn ?? null, stopped: false, currentId: current.id, ...over });

describe("no Check Again is ever left out of the week (NEW-B2C-41)", () => {
  const A = current.id;
  const B = "perimeter-and-area";
  const due = (opens) => ({ ...used(addDays(opens, -7)), check: check(addDays(opens, -7)) });
  const checksIn = (days) => days.filter((d) => d.kind === "check").map((d) => [d.skillId, d.day]);
  const SAT = "2026-12-26";
  const SUN = "2026-12-27";
  test("one that opens on a school test day is shown the day after", () => {
    const days = plan({ [B]: due(SAT) }, { prefs: { testOn: SAT } });
    assert.deepEqual(checksIn(days), [[B, SUN]]);
    assert.equal(days.find((d) => d.day === SAT).kind, "test");
  });
  test("one that is overdue, with a school test today, is shown tomorrow", () => {
    assert.deepEqual(checksIn(plan({ [B]: due("2026-12-17") }, { prefs: { testOn: T } })), [[B, "2026-12-24"]]);
  });
  test("two that open the same day are shown on two days, and a third after them", () => {
    assert.deepEqual(checksIn(plan({ [A]: due(SAT), [B]: due(SAT) })), [[A, SAT], [B, SUN]]);
    assert.deepEqual(checksIn(plan({ x: due(SAT), [B]: due(SAT), [A]: due(SAT) }, { prefs: { testOn: SUN } })), [[A, SAT], [B, "2026-12-28"], ["x", "2026-12-29"]]);
  });
  test("the order of the record changes nothing", () => {
    assert.deepEqual(plan({ [A]: due(SAT), [B]: due(SAT) }), plan({ [B]: due(SAT), [A]: due(SAT) }));
  });
  test("the one that opened first comes first, and a later one makes room", () => {
    assert.deepEqual(checksIn(plan({ [B]: due(SUN), x: due(SAT), y: due(SAT) })), [["x", SAT], ["y", SUN], [B, "2026-12-28"]]);
  });
  test("a day off still takes a check, and no work is lost to it", () => {
    const [with_, without] = [plan({ [B]: due(SAT) }), plan()];
    assert.deepEqual(checksIn(with_), [[B, SAT]]);
    assert.deepEqual(with_.filter((d) => d.kind === "work").map((d) => d.title), without.filter((d) => d.kind === "work").map((d) => d.title));
  });
  test("a child who stopped is done for today, on both pages, and the check is there tomorrow", () => {
    const records = { [A]: due(T) };
    const today = (stopped) => todayJob({ today: T, prefs: DEFAULT_PREFERENCES, records, current, upNext: upNext[0], titles: TITLES, stoppedOn: stopped ? T : null });
    const days = plan(records, { stopped: true });
    assert.deepEqual([days[0].part, today(true).heading], ["Done for Today", "Done for Today"]);
    assert.deepEqual(checksIn(days), [[A, "2026-12-24"]]);
    assert.deepEqual([plan(records)[0].part, today(false).heading], ["Check Again", "Check Again"]);
  });
  test("one they went on to open after stopping is still today's", () => {
    const open = { ...due(T), followup: { openedOn: T, answers: [] } };
    assert.deepEqual(checksIn(plan({ [A]: open }, { stopped: true })), [[A, T]]);
  });
  test("a check already open comes before any other, as it does on Today", () => {
    const records = { [A]: due(T), [B]: { ...due(T), followup: { openedOn: T, answers: [] } } };
    const job = todayJob({ today: T, prefs: DEFAULT_PREFERENCES, records, current, upNext: upNext[0], titles: TITLES, stoppedOn: null });
    assert.deepEqual([plan(records)[0].skillId, job.skill.id], [B, B]);
  });
  test("Today and the Plan name the same skill when two are open", () => {
    const records = { [B]: due("2026-12-10"), [A]: due(T) };
    const job = todayJob({ today: T, prefs: DEFAULT_PREFERENCES, records, current, upNext: upNext[0], titles: TITLES, stoppedOn: null });
    assert.deepEqual([plan(records)[0].skillId, job.skill.id, job.heading], [A, A, "Check Again"]);
    assert.deepEqual(checksIn(plan(records)), [[A, T], [B, "2026-12-24"]]);
  });
  test("the current skill's keeps the day Today gives it, however many others wait", () => {
    const N = "2026-12-24";
    const records = { x: due("2026-12-10"), y: due("2026-12-11"), [A]: due(N) };
    assert.deepEqual(checksIn(plan(records)), [["x", T], [A, N], ["y", "2026-12-25"]]);
    const job = todayJob({ today: N, prefs: DEFAULT_PREFERENCES, records, current, upNext: upNext[0], titles: TITLES, stoppedOn: null });
    assert.deepEqual([job.skill.id, job.heading], [A, "Check Again"]);
  });
  test("the Sunday Page names the Plan's day, not the day it opened", () => {
    const prefs = { testOn: SAT };
    const records = { [B]: due(SAT) };
    const said = comesNext(plan(records, { prefs }), checksOf(records, { prefs }), TITLES, T);
    assert.ok(said.some((n) => n.name === "Perimeter and Area" && n.part === "Check Again on Sunday, 27 Dec"), JSON.stringify(said));
  });
  test("one that is open is said to be open, even when a school test puts it off to tomorrow", () => {
    const prefs = { testOn: T };
    const records = { [B]: due("2026-12-17") };
    assert.deepEqual(comesNext(plan(records, { prefs }), checksOf(records, { prefs }), TITLES, T)[0], { name: "Perimeter and Area", part: "Check Again is open now" });
  });
  test("one that is done, or was not passed, is not shown again", () => {
    const failed = { ...used("2026-12-19"), check: check("2026-12-19", false) };
    const finished = { ...due("2026-12-22"), followup: check("2026-12-22") };
    assert.deepEqual(checksOf({ [A]: failed, [B]: finished }), []);
  });
  test("no page works the day out for itself", () => {
    for (const f of ["app/(app)/(child)/plan/page.tsx", "app/(app)/(child)/today/page.tsx"]) assert.doesNotMatch(read(f), /followUpOpensOn/, f);
    assert.match(read("app/(app)/(child)/sunday/page.tsx"), /comesNext\(plan, checkDays\(\{ records, today, testOn: prefs\.testOn, stopped, currentId: CURRENT_SKILL_ID \}\)/);
  });
});

describe("the Plan in blocks", () => {
  test("days of one skill, one after the other, are one block", () => {
    const days = planDays(plan());
    assert.deepEqual(days.map((d) => [d.name, d.first, d.last, d.span]), [
      ["Equivalent Fractions", true, false, 3], ["Equivalent Fractions", false, false, 3], ["Equivalent Fractions", false, true, 3],
      [null, true, true, 1], [null, true, true, 1],
      ["Generate Equivalent Fractions", true, false, 2], ["Generate Equivalent Fractions", false, true, 2],
    ]);
  });
  test("a day off, a check and a test each break it, and stand alone", () => {
    const other = { "perimeter-and-area": { ...used("2026-12-17"), check: check("2026-12-17") } };
    const days = planDays(plan(other, { prefs: { days: [1, 2, 3, 4, 5, 6], testOn: "2026-12-26" } }));
    assert.deepEqual(days.map((d) => [d.kind, d.name, d.part, d.span]).slice(0, 4), [
      ["work", "Equivalent Fractions", "Starting Check and Lesson", 1],
      ["check", "Perimeter and Area", "Check Again", 1],
      ["work", "Equivalent Fractions", "Practise and Apply", 1],
      ["test", "School Test", "No New Work", 1],
    ]);
    assert.ok(days.slice(0, 4).every((d) => d.first && d.last));
  });
  test("a check beside work on the same skill is not hidden inside its block", () => {
    const a = { skillId: "a", name: "A", title: "", part: "", why: "", day: T };
    assert.deepEqual(planDays([{ ...a, kind: "check" }, { ...a, kind: "work" }, { ...a, kind: "work" }]).map((d) => d.span), [1, 2, 2]);
  });
  test("the title that Today reads is the name and the part, as it was", () => {
    for (const d of plan({ "perimeter-and-area": { ...used("2026-12-18"), check: check("2026-12-18") } })) if (d.kind === "work" || d.kind === "check") assert.equal(d.title, `${d.name}: ${d.part}`);
  });
  test("smaller letters only for a name that needs them", () => {
    const of = (name, n) => planDays(Array.from({ length: n }, () => ({ skillId: "a", name, title: "", part: "", why: "", kind: "work", day: T })))[0].long;
    const longest = "Sorting a made up name of nearly fifty letters now"; // invented, as long as the longest there is
    assert.deepEqual([of("Perimeter and Area", 1), of(longest, 1), of(longest, 2), of(longest, 3), of("Generate Equivalent Fractions", 2)], [false, true, true, false, false]);
    // One long word is enough: it must fit across a single day in one piece.
    assert.deepEqual([of("Unsurprisingly so", 1), of("Half–unsurprisingly", 1), of("Unsurprisingly so", 2)], [true, true, false]);
  });
});

describe("the Sunday Page's headline", () => {
  const page = (twice, once, gaps, daysPractised = 1) => ({
    proved: [...Array(twice).fill({ skillId: "a", again: true, on: T, apart: 7 }), ...Array(once).fill({ skillId: "b", again: false, on: T, apart: 0 })],
    notYet: Array(gaps).fill("c"),
    daysPractised,
  });
  const say = (...n) => weekHeadline(page(...n), "Anaya");
  test("every kind of week, in the words he approved", () => {
    assert.equal(say(1, 0, 0), "One more skill Anaya can do alone");
    assert.equal(say(3, 0, 0), "3 more skills Anaya can do alone");
    assert.equal(say(1, 0, 1), "One more skill Anaya can do alone, and one to go back to");
    assert.equal(say(2, 0, 2), "2 more skills Anaya can do alone, and 2 to go back to");
    assert.equal(say(0, 1, 1), "One skill done alone, and one to go back to");
    assert.equal(say(0, 2, 2), "2 skills done alone, and 2 to go back to");
    assert.equal(say(0, 1, 0), "One skill done alone for the first time");
    assert.equal(say(0, 2, 0), "2 skills done alone for the first time");
    assert.equal(say(0, 0, 1), "One skill to go back to");
    assert.equal(say(0, 0, 2), "2 skills to go back to");
    assert.equal(say(0, 0, 0), "Practice came first this week");
    assert.equal(say(0, 0, 0, 0), "A quiet week");
  });
  test("it says a child can do it alone only when it was proved twice, and it never leaves out a gap", () => {
    for (const a of [0, 1, 2]) for (const b of [0, 1, 2]) for (const c of [0, 1, 2]) {
      const line = say(a, b, c);
      assert.equal(/can do alone/.test(line), a > 0, line);
      assert.equal(/go back to/.test(line), c > 0, line);
      assert.doesNotMatch(line, /\b(1|0) |One skills|\d skill\b/, line);
    }
  });
});

describe("the Sunday Page's facts", () => {
  test("the days practised are the real days, Monday first", () => {
    const page = sundayPage({ a: used("2026-12-14"), b: used("2026-12-20"), c: used("2026-12-16"), d: used("2026-12-21") }, T);
    assert.deepEqual([page.practisedOn, page.daysPractised], [[0, 2, 6], 3]);
  });
  test("the days between the two checks are counted, not taken to be a week", () => {
    const [p] = sundayPage({ a: { ...used("2026-12-01"), check: check("2026-12-03"), followup: check("2026-12-15") } }, T).proved;
    assert.equal(p.apart, 12);
    assert.equal(provedLine(p), "Done alone twice, 12 days apart.");
  });
  test("what was done twice comes before what was done once", () => {
    const page = sundayPage({ a: { ...used("2026-12-14"), check: check("2026-12-16") }, b: { ...used("2026-12-01"), check: check("2026-12-08"), followup: check("2026-12-15") } }, T);
    assert.deepEqual(page.proved.map((p) => [p.skillId, p.again]), [["b", true], ["a", false]]);
  });
  test("a week over a month's or a year's end is written so nobody can misread it", () => {
    assert.equal(formatDays("2026-12-14", "2026-12-20"), "14 to 20 Dec 2026");
    assert.equal(formatDays("2026-11-30", "2026-12-06"), "30 Nov to 6 Dec 2026");
    assert.equal(formatDays("2026-12-28", "2027-01-03"), "28 Dec 2026 to 3 Jan 2027");
  });
});

describe("what comes next is the plan's own next work, and no second check is lost", () => {
  const next = (records, today = T) => comesNext(plan(records, { today }), checksOf(records, { today }), TITLES, today);
  test("on a Sunday, a second check that opens after the plan's last day is still there", () => {
    const sunday = "2026-12-20";
    const records = { "equivalent-fractions": { ...used("2026-12-18"), check: check(sunday) } };
    assert.ok(!plan(records, { today: sunday }).some((d) => d.kind === "check"), "the plan ends the day before it opens");
    assert.deepEqual(next(records, sunday), [
      { name: "Generate Equivalent Fractions", part: "Starting Check and Lesson" },
      { name: "Equivalent Fractions", part: "Check Again on Sunday, 27 Dec" },
    ]);
  });
  test("one that is open already comes first and says so", () => {
    const records = { "equivalent-fractions": { ...used("2026-12-10"), check: check("2026-12-12") } };
    assert.deepEqual(next(records)[0], { name: "Equivalent Fractions", part: "Check Again is open now" });
  });
  test("it is the Plan's first work, in every state", () => {
    const Y = "2026-12-22";
    for (const r of [E, { ...E, start: [ok(1, Y), ok(2, Y)] }, used(Y), { ...used(Y), check: check(Y, false) }, { ...used(Y), check: check(Y, false), recoveredOn: Y }, { ...used(Y), check: check(Y) }]) {
      const records = { "equivalent-fractions": r };
      const work = plan(records).find((d) => d.kind === "work");
      assert.ok(next(records).some((n) => n.name === work.name && n.part === work.part));
    }
  });
  test("a skill whose check showed a gap goes to its Recovery Session", () => {
    assert.deepEqual(next({ "equivalent-fractions": { ...used("2026-12-21"), check: check("2026-12-22", false) } }), [{ name: "Equivalent Fractions", part: "Recovery Session" }]);
  });
});

describe("screen, paper and message say the same", () => {
  const share = (records, today = T) => shareText({ page: sundayPage(records, today), name: "Anaya", week: "14 to 20 Dec 2026", titles: TITLES, nextOf: (id) => path.nextFor(records[id], today) });
  test("the message uses the page's own sentences", () => {
    const records = { "perimeter-and-area": { ...used("2026-12-01"), check: check("2026-12-03"), followup: check("2026-12-15") }, "equivalent-fractions": { ...used("2026-12-14"), check: check("2026-12-18", false) } };
    assert.equal(share(records), "Anaya’s week at Krama Home, 14 to 20 Dec 2026\nPerimeter and Area: Done alone twice, 12 days apart.\nEquivalent Fractions: Not there yet. A Recovery Session comes next, then a fresh check.\nFrom Krama Home");
  });
  test("a week with no practice says so in words", () => {
    assert.match(share({}), /\nNo practice this week\.\n/);
    assert.match(share({ a: { ...E, start: [ok(1, "2026-12-16")] } }), /\n1 day of practice\.\n/);
    for (const records of [{}, { a: { ...E, start: [ok(1, "2026-12-16")] } }]) assert.doesNotMatch(share(records), /\b0\b/);
  });
  test("a finished Recovery Session is no longer called next", () => {
    assert.match(notYetLine({ kind: "recover" }), /A Recovery Session comes next/);
    assert.doesNotMatch(notYetLine({ kind: "fresh-check" }), /Recovery Session comes next/);
  });
  test("the page has no sentence of its own for these", () => {
    const page = read("app/(app)/(child)/sunday/page.tsx");
    assert.doesNotMatch(page, /a week apart|Done alone|isn’t there yet|days of practice/);
    for (const f of ["weekHeadline", "provedLine", "notYetLine", "comesNext", "shareText"]) assert.match(page, new RegExp(`${f}\\(`));
  });
});

describe("a Recovery Session can always be finished", () => {
  const content = (n) => ({ questions: Array.from({ length: n }, (_, i) => ({ id: `q${i}`, step: "practise", buddyAsk: { ask: "?", options: [] } })) });
  test("with no small question, with one, and with more", () => {
    assert.deepEqual([0, 1, 2, 5].map((n) => smallQuestions(content(n)).length), [0, 1, 2, 2]);
    assert.deepEqual([0, 1, 2].map(endOf), [1, 2, 3]);
  });
  test("it is noted on the way into the end, wherever the child comes from", () => {
    const page = read("app/(app)/recovery/[skillId]/page.tsx");
    assert.match(page, /if \(to === end\) finishRecovery\(skill\.id\);/);
    assert.equal(page.match(/finishRecovery\(/g).length, 1);
  });
  test("nobody is told they talked it through after the picture alone", () => assert.match(read("app/(app)/recovery/[skillId]/page.tsx"), /talked \? endLine : PLAIN\["recover-end"\]/));
  test("its address has one page, in the same room as a step", () => {
    assert.ok(!existsSync(new URL("app/(app)/(child)/recovery", root)), "two pages at one address stop the build");
    assert.match(read("app/(app)/recovery/[skillId]/page.tsx"), /RoomFrame/);
  });
});

test("the round button stands in a room's bar only when the room's frame says so", () => {
  // One address can show the room or an ordinary page: a closed Recovery Session must keep the way to the Buddy or to a person in reach.
  assert.match(read("components/path/FocusFrame.tsx"), /<BuddyDock step=\{step\} room \/>/);
  assert.doesNotMatch(read("components/shell/ChildShell.tsx"), /BuddyDock[^>]*room/);
  for (const f of ["components/buddy/BuddyDock.tsx", "components/shell/TalkToSomeone.tsx"]) assert.doesNotMatch(read(f), /isRoom|startsWith\("\/step/);
});

test("nothing shows through the strip under the Buddy's message box", () => {
  const box = /\.k-talk-box \{[^}]*background: linear-gradient\(([^;]*)\);/.exec(readFileSync(new URL("app/look.css", root), "utf8"));
  assert.match(box[1], /rgba\(20, 16, 47, 0\), #14102f 16px$/);
});
