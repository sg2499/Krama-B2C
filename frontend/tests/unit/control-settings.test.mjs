// Krama Control, Learning and Settings: how a change is tried, used and put
// back, what can never be changed there, and that no page says something the
// child's screens don't.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { everyReply } from "../../.test-build/lib/buddy.mjs";
import * as C from "../../.test-build/lib/control/course.mjs";
import * as I from "../../.test-build/lib/control/insights.mjs";
import * as R from "../../.test-build/lib/control/record.mjs";
import * as S from "../../.test-build/lib/control/settings.mjs";
import * as V from "../../.test-build/lib/control/view.mjs";
import * as W from "../../.test-build/lib/control/words.mjs";
import { freshState, meet } from "../../.test-build/lib/home.mjs";
import { LINES, WELCOME } from "../../.test-build/lib/lines.mjs";
import { FOLLOW_UP_DAYS, MINUTES, QUIET_MINUTES, STEP_SIZE } from "../../.test-build/lib/path.mjs";
import { CHAPTERS, TITLES } from "../../.test-build/lib/sample/course.mjs";
import { OTHER_FAMILIES } from "../../.test-build/lib/sample/families.mjs";
import { DEFAULT_PREFERENCES } from "../../.test-build/lib/sample/family.mjs";
import { AWAY } from "../../.test-build/lib/today.mjs";
import { sayTo } from "./krama-on.mjs";

const T = "2026-12-23";
const WHY = "Three felt short to many";
const SAW = "They finished it and got more right";
const none = R.freshControl();
const P = S.PRACTICE;
const all = S.everySetting().map((x) => x.setting);
const byId = (id) => all.find((s) => s.id === id);
const see = (c, s = null) => V.look(s === null ? null : JSON.stringify(s), c);
const tried = R.tryChange(none, P, "4 Questions", WHY, T);
const used = R.applyChange(tried, P, 1, SAW, T);
const src = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");

describe("a change is tried first, then used, then can be put back", () => {
  test("tried: everyone keeps what they have", () => {
    assert.deepEqual([R.forEveryone(tried, P), R.trialOf(tried, P).after], ["3 Questions", "4 Questions"]);
    assert.deepEqual([tried.entries[0].before, tried.entries[0].after], ["3 Questions", "4 Questions"]);
  });
  test("used: everyone has it, and nothing is being tried", () => assert.deepEqual([R.forEveryone(used, P), R.trialOf(used, P), used.entries[1].before], ["4 Questions", undefined, "3 Questions"]));
  test("nothing goes to everyone that wasn't tried", () => {
    assert.equal(R.applyChange(none, P, 1, SAW, T), none);
    assert.equal(R.applyChange(tried, P, 7, SAW, T), tried, "not the change that was looked at");
    const stopped = R.undo(tried, 1, T);
    assert.equal(R.applyChange(stopped, P, 1, SAW, T), stopped, "a tab that still shows a stopped one");
  });
  test("a reason both times", () => {
    for (const bad of ["", "  ", "......", "ok"]) assert.ok(R.tryChange(none, P, "4 Questions", bad, T) === none && R.applyChange(tried, P, 1, bad, T) === tried, bad);
  });
  test("only what is on the list, never what it already is, and one at a time", () => {
    for (const to of ["9 Questions", "", "3 Questions", undefined]) assert.equal(R.tryChange(none, P, to, WHY, T), none, String(to));
    assert.equal(R.tryChange(tried, P, "5 Questions", WHY, T), tried);
    assert.notEqual(R.tryChange(tried, byId("away"), "5 Days", WHY, T), tried, "another setting may be tried beside it");
  });
  test("each Undo goes exactly one step back", () => {
    const back = R.undo(used, 2, T);
    assert.deepEqual([R.forEveryone(back, P), R.trialOf(back, P).id], ["3 Questions", 1], "used is undone: it is being tried again");
    assert.equal(R.undo(used, 1, T), used, "the trial can't be undone under it");
    const start = R.undo(back, 1, T);
    assert.deepEqual([R.forEveryone(start, P), R.trialOf(start, P), start.entries.length], ["3 Questions", undefined, 4]);
  });
  test("with a second change being tried, the first can't be pulled out from under it", () => {
    const second = R.tryChange(used, P, "5 Questions", WHY, T);
    assert.deepEqual([second.entries[2].before, R.canUndo(second, second.entries[1]), R.canUndo(second, second.entries[2])], ["4 Questions", false, true]);
    assert.equal(R.forEveryone(R.undo(R.applyChange(second, P, 3, SAW, T), 4, T), P), "4 Questions");
  });
  test("a kept word that is on no list is not believed", () => assert.equal(R.forEveryone({ entries: [{ ...used.entries[1], after: "99 Questions" }] }, P), "3 Questions"));
  test("a trial is on Today, last of all, until it is used or stopped", () => {
    const kinds = (c) => V.needs(see(c)).map((n) => n.kind);
    assert.deepEqual([kinds(none).includes("trial"), kinds(tried).at(-1), kinds(used).includes("trial"), kinds(R.undo(tried, 1, T)).includes("trial")], [false, "trial", false, false]);
    const n = V.needs(see(tried)).at(-1);
    assert.deepEqual([n.line, n.href], ["Practice Questions in Each Skill: 3 Questions to 4 Questions.", "/control/learning/path#practice"]);
  });
  test("the Buddy's switch is never tried, and no setting is about one family", () => {
    assert.ok(!all.some((s) => s.id === "buddy") && !all.some((s) => /^f\d/.test(s.id)));
    assert.equal(new Set(all.map((s) => s.id)).size, all.length);
  });
});

describe("what it says now is what a child's screens use", () => {
  test("each number comes from the constant itself", () => {
    assert.equal(P.start, `${STEP_SIZE.practise} Questions`);
    assert.equal(byId("minutes").start, `${MINUTES.slice(0, -1).join(", ")} or ${MINUTES.at(-1)} Minutes`);
    assert.equal(byId("quiet").start, `After ${QUIET_MINUTES} Minute`);
    assert.equal(byId("away").start, `${AWAY} Days`);
    for (const s of all) assert.ok(s.options.includes(s.start) && s.options.length > 1, s.id);
  });
  test("and the screens use those constants, not numbers of their own", () => {
    assert.match(src("components/PreferencesForm.tsx"), /MINUTES\.map/);
    assert.match(src("components/path/PracticeRunner.tsx"), /QUIET_MINUTES \* 60_000/);
  });
  test("what Mastered means can't be changed: it is shown, and there is no setting for it", () => {
    const words = S.FIXED_RULES.map((r) => r.line).join(" ");
    assert.match(words, new RegExp(`Two of two right, alone.*two different ones right, ${FOLLOW_UP_DAYS} days later`));
    assert.match(words, /No AI marks anything/);
    assert.deepEqual([STEP_SIZE.check, STEP_SIZE.followup], [2, 2]);
    for (const s of all) assert.doesNotMatch(`${s.id} ${s.name}`, /check|follow|master|mark|repeat|approve/i, s.id);
  });
});

describe("a chapter opens only with all three", () => {
  const full = { approved: { done: 30, of: 30 }, signedOffOn: "2026-12-18", skills: { done: 2, of: 2 } };
  const chapter = (facts) => C.chapterSetting({ id: "x", name: "X", facts });
  const opens = (facts) => R.tryChange(none, chapter(facts), C.OPEN, WHY, T) !== none;
  test("each one missing keeps it shut, whoever asks, and it says which", () => {
    assert.ok(opens(full));
    const lacks = [[{ approved: { done: 29, of: 30 } }, /every question approved/], [{ signedOffOn: null }, /the sign-off, with its date/], [{ skills: { done: 1, of: 2 } }, /enough questions in every skill/]];
    for (const [less, says] of lacks) {
      const facts = { ...full, ...less };
      assert.equal(opens(facts), false);
      assert.deepEqual(C.missing(facts).length, 1);
      assert.match(chapter(facts).refuse(C.OPEN), says);
    }
  });
  test("nothing loaded is never all of it done", () => {
    assert.equal(opens({ approved: { done: 0, of: 0 }, signedOffOn: "2026-12-18", skills: { done: 0, of: 0 } }), false);
  });
  test("one that lost a fact while it was being tried can't go to everyone", () => {
    const c = R.tryChange(none, chapter(full), C.OPEN, WHY, T);
    assert.equal(R.applyChange(c, chapter({ ...full, signedOffOn: null }), 1, SAW, T), c);
  });
  test("no real chapter has a pretend approval, and none can be opened", () => {
    const rows = C.realChapters(STEP_SIZE.practise);
    assert.deepEqual(rows.map((r) => r.name), CHAPTERS.map((c) => `${c.number}. ${c.title}`));
    for (const r of rows) assert.ok(r.facts.approved.done === 0 && r.facts.signedOffOn === null && !opens(r.facts), r.name);
  });
  test("the two invented ones say so, and are in no course", () => {
    assert.deepEqual(C.INVENTED_CHAPTERS.map((c) => opens(c.facts)), [true, false]);
    for (const c of C.INVENTED_CHAPTERS) assert.ok(/^Invented/.test(c.name) && !CHAPTERS.some((x) => x.id === c.id));
  });
  test("enough is counted from the steps: every one of them, and two more for a fresh check", () => {
    assert.equal(C.questionsNeeded(STEP_SIZE.practise), 2 + 3 + 1 + 1 + 2 + 2 + 2);
    const q = (step, n) => Array.from({ length: n }, () => ({ step }));
    const skill = (questions) => ({ content: { questions } });
    const path = [...q("start", 2), ...q("practise", 3), ...q("apply", 1), ...q("fix", 1), ...q("check", 2), ...q("followup", 2)];
    assert.deepEqual([C.hasEnough(skill(path), 3), C.hasEnough(skill([...path, ...q("check", 2)]), 3), C.hasEnough(skill([...path, ...q("check", 2)]), 4), C.hasEnough({}, 3)], [false, true, false, false]);
    assert.equal(C.hasEnough(skill([...path.filter((x) => x.step !== "fix"), ...q("check", 9)]), 3), false, "more of one step never stands in for another");
  });
  test("a different number of practice questions is counted at once", () => assert.deepEqual([S.practiceNow(none), S.practiceNow(tried), S.practiceNow(used)], [3, 3, 4]));
});

describe("insights", () => {
  test("the first checks agree with each family's own days", () => {
    for (const f of OTHER_FAMILIES) {
      const right = f.checks.filter((c) => c.right).length;
      assert.equal(right > 0, f.firstProvedOn !== null, f.id);
      assert.ok(right >= f.again.of && f.checks.length <= f.days.length, f.id);
      assert.equal(new Set(f.checks.map((c) => c.skillId)).size, f.checks.length, f.id);
      for (const c of f.checks) assert.ok(TITLES[c.skillId], c.skillId);
    }
  });
  test("missed most comes first, and no skill is missed more often than it was tried", () => {
    const rows = I.mostMissed(see(none).families);
    assert.equal(rows[0].title, "Equivalent Fractions");
    assert.deepEqual(rows.map((r) => r.missed), rows.map((r) => r.missed).sort((a, b) => b - a));
    for (const r of rows) assert.ok(r.missed > 0 && r.missed <= r.tried, r.title);
  });
  test("the sample child counts only once she has begun", () => {
    const area = (s) => see(none, s).families[0].checks;
    assert.deepEqual([see(none).families[0].checks, area(meet(freshState("on"), DEFAULT_PREFERENCES, true))], [[], [{ skillId: "perimeter-and-area", right: true }]]);
  });
  test("disputed questions add up to the review page", () => {
    const v = see(none);
    const rows = I.mostDisputed(v.disputes);
    assert.equal(rows.reduce((n, r) => n + r.children, 0), v.disputes.length);
    assert.deepEqual([rows[0].questionId, rows[0].children, rows[0].waiting], ["P5-AREA-04", 2, 2]);
    const settled = see(R.settleQuestion(none, rows[0].key, R.QUESTION_RIGHT, "", T));
    assert.equal(I.mostDisputed(settled.disputes)[0].waiting, 1);
  });
  test("nobody is named, and what waits for the lawyer has no figure", () => {
    const page = src("components/control/Learning.tsx");
    assert.doesNotMatch(page, /\.child\b|\.parent\b|family\.id/);
    for (const name of ["Where Children Stop", "Sunday Pages Opened"]) assert.match(page, new RegExp(`name: "${name}", line: "[^"0-9]+", tag: "Not Counted"`), name);
  });
});

describe("the Buddy's words", () => {
  const words = W.everyWord();
  const has = (en, hi) => words.some((s) => s.lines.some((l) => l.en === en && (hi === undefined || l.hi === hi)));
  test("every reply, every line on a page and the welcome are there, in both languages", () => {
    for (const r of everyReply()) assert.ok(has(r.en, r.hi), r.en);
    for (const l of [...Object.values(LINES).flat(), ...Object.values(WELCOME)]) assert.ok(has(l.en, l.hi), l.en);
    for (const q of CHAPTERS.flatMap((c) => c.skills).flatMap((s) => s.content?.questions ?? [])) if (q.buddyAsk) assert.ok([q.buddyAsk.ask, ...q.buddyAsk.options.map((o) => o.reply)].every((t) => has(t)), q.id);
  });
  test("each has a name in plain words, and no code word is shown", () => {
    for (const s of words) assert.match(s.when, /^[“A-Z]/, s.id);
    assert.equal(new Set(words.map((s) => s.id)).size, words.length);
    for (const key of Object.keys(W.REPLY_WHEN)) assert.ok(everyReply().some((r) => r.key === key), key);
  });
  test("danger and care are one group, and it comes first", () => {
    const urgent = new Set(everyReply().filter((r) => r.tone === "danger" || r.tone === "care").map((r) => `reply-${r.key}`));
    assert.deepEqual(new Set(words.filter((s) => s.group === "danger").map((s) => s.id)), urgent);
    assert.equal(words[0].group, "danger");
  });
  test("found by its words in either language, or by when it is said", () => {
    const n = (typed, group = "all") => W.countLines(W.findWords(words, typed, group));
    assert.equal(n(""), W.countLines(words));
    for (const typed of ["1098", "Don't keep it", "bharose wale", "goodbye", "MASTERED"]) assert.ok(n(typed) > 0 && n(typed) < n(""), typed);
    assert.equal(n("zebra crossing"), 0);
    assert.ok(n("1098", "pages") === 0 && n("1098", "danger") > 5);
  });
});

describe("plans, notices and limits", () => {
  test("no price, free period, refund rule or spending figure is anywhere in Krama Control", () => {
    const files = readdirSync(new URL("../../components/control/", import.meta.url)).map((f) => `components/control/${f}`).concat(["settings", "course", "insights", "words"].map((f) => `lib/control/${f}.ts`));
    for (const f of files) assert.doesNotMatch(src(f), /₹|\bRs\.?\s?\d|rupee|\bINR\b|\b\d+%/i, f);
  });
  test("a notice never has a child's result in it, and one that a parent needs can't be stopped", () => {
    const needed = ["confirm", "agreed", "parent-code", "password", "contact", "record", "deleted"];
    assert.deepEqual(S.NOTICES.filter((n) => !n.setting).map((n) => n.id), needed);
    for (const n of S.NOTICES) assert.doesNotMatch(`${n.subject} ${n.body}`, /right|wrong|mastered|missed|\bof \d|\d{6}/i, n.id);
  });
  test("what the notices promise, and what waits for the lawyer (NEW-B2C-23)", () => {
    const sunday = S.NOTICES.find((n) => n.id === "sunday");
    assert.match(sunday.body, /The answer to the question to ask at dinner/);
    assert.deepEqual(S.LATER_ON_WHATSAPP.map((l) => l.name), ["A Skill Is Finished", "A Check Is Passed", "The Second Check Is Due"]);
    for (const l of S.LATER_ON_WHATSAPP) assert.ok(!S.NOTICES.some((n) => n.name === l.name), "it is not sent now");
    const page = src("components/control/PlansNotices.tsx");
    assert.match(page, /Never in a notice:<\/strong> what a child writes to the Buddy\./);
    assert.match(page, /LATER_ON_WHATSAPP\.map\(\(row\) => \(\{ \.\.\.row, tag: "Waiting for Our Lawyer" \}\)\)/);
  });
  test("the daily limit's choices, and a choice that was taken off the list", () => {
    assert.deepEqual(S.BUDDY_LIMIT.options, ["No Limit", "10 Messages", "20 Messages", "30 Messages", "40 Messages"]);
    const old = { entries: [{ id: 1, on: T, who: "Krama Admin", what: "try-change", about: "buddy-limit", before: "No Limit", after: "60 Messages", reason: WHY }] };
    assert.equal(R.trialOf(old, S.BUDDY_LIMIT), undefined);
    const now = R.tryChange(old, S.BUDDY_LIMIT, "30 Messages", WHY, T);
    assert.equal(R.trialOf(now, S.BUDDY_LIMIT)?.after, "30 Messages");
    const kept = { entries: [{ ...old.entries[0], what: "use-change" }] };
    assert.equal(R.forEveryone(kept, S.BUDDY_LIMIT), "No Limit");
  });
  test("the daily limit says that danger is always answered", () => assert.match(S.BUDDY_LIMIT.line, /shows danger is always answered/));
  test("messages written today are her own, and only today's", () => {
    const s = sayTo(sayTo(meet(freshState("on"), DEFAULT_PREFERENCES, true), "hello", "2026-12-22"), "bye", T);
    assert.deepEqual([see(none).wroteToday, see(none, s).wroteToday], [0, 1]);
  });
});
