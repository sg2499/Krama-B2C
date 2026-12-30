// Welcome, Learn, a chapter and the question screens in the new look, 28 Dec 2026.
// Learn stays true whichever chapter the class is on, nothing in the room beside
// a question can send an answer, and the words name no board, class or subject.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import * as path from "../../.test-build/lib/path.mjs";
import { goldEnd } from "../../.test-build/lib/gold.mjs";
import { chapterCard, countsIn, countWords, halfOf, leadOf } from "../../.test-build/lib/learnView.mjs";
import { isWhole } from "../../.test-build/lib/places.mjs";
import { todayJob } from "../../.test-build/lib/today.mjs";
import { LINES, WELCOME, fill } from "../../.test-build/lib/lines.mjs";
import { PLAIN, PLAIN_WELCOME } from "../../.test-build/lib/plain.mjs";
import { CHAPTERS, TITLES, findChapter } from "../../.test-build/lib/sample/course.mjs";
import { DEFAULT_PREFERENCES } from "../../.test-build/lib/sample/family.mjs";

const root = new URL("../../", import.meta.url);
const raw = (f) => readFileSync(new URL(f, root), "utf8");
const read = (f) => raw(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1").replace(/^import .*$/gm, "");
const T = "2026-12-23";
const Y = "2026-12-22";
const ok = (id, on = Y, extra = {}) => ({ questionId: String(id), given: "A", right: true, tries: 1, helped: false, on, ...extra });
const current = { id: "equivalent-fractions", title: "Equivalent Fractions" };
const upNext = { id: "c2-s7", title: "Generate Equivalent Fractions" };
const E = path.emptyRecord();
const learned = { ...E, start: [ok(1), ok(2)], learnedOn: Y };
const passed = { ...learned, practise: [ok(3), ok(4), ok(5)], apply: [ok(6)], check: { openedOn: Y, finishedOn: Y, answers: [ok(7), ok(8)] } };
const done = { ...passed, check: { ...passed.check, finishedOn: "2026-12-10" }, followup: { openedOn: Y, finishedOn: Y, answers: [ok(9), ok(10)] } };
const jobOf = (records, more = {}) => todayJob({ today: T, prefs: DEFAULT_PREFERENCES, stoppedOn: null, titles: TITLES, current, upNext, records, ...more });
const CH2 = findChapter("ch2");

describe("Learn says what is true, whichever chapter the class is on", () => {
  const lead = (classOn, records = { [current.id]: learned }) => leadOf({ job: jobOf(records), classChapterId: classOn, records, today: T });
  test("the chapter in front is the one that holds the work", () => {
    for (const c of CHAPTERS) assert.equal(lead(c.id).chapter.id, "ch2", c.id);
    const open = { "perimeter-and-area": { ...learned, check: { openedOn: T, answers: [ok(1, T)] } } };
    assert.equal(leadOf({ job: jobOf(open), classChapterId: "ch2", records: open, today: T }).chapter.id, "ch11");
  });
  test("it says your class is here only when it is", () => {
    assert.equal(lead("ch2").where, "Your class is on this chapter.");
    assert.equal(lead("ch5").where, "Your class is on Chapter 5, Far and Near.");
    assert.equal(lead("ch11").where, "Your class is on Chapter 11, Grandmother’s Quilt.");
    assert.equal(lead("gone").where, "", "a chapter that is no longer in the book is not named");
  });
  test("the skill it names is today's, and the word beside it fits", () => {
    assert.deepEqual([lead("ch2").skill.id, lead("ch2").label], [current.id, "You are on"]);
    assert.deepEqual([lead("ch2", {}).skill.id, lead("ch2", {}).label], [current.id, "Up next"]);
    const next = lead("ch2", { [current.id]: passed });
    assert.deepEqual([next.skill.id, next.label], [upNext.id, "Up next"]);
    const today = { ...done, followup: { ...done.followup, finishedOn: T } };
    assert.deepEqual([lead("ch2", { [current.id]: today }).skill.id, lead("ch2", { [current.id]: today }).label], [current.id, "Finished today"]);
    // Mastered last week, and a school test today: nothing was finished today.
    const onTest = { [current.id]: done };
    const testDay = leadOf({ job: jobOf(onTest, { prefs: { ...DEFAULT_PREFERENCES, testOn: T } }), classChapterId: "ch2", records: onTest, today: T });
    assert.deepEqual([testDay.skill.id, testDay.label], [current.id, "Mastered"]);
  });
  test("the counts are counted, never typed in", () => {
    assert.deepEqual(countsIn(CH2, { [current.id]: learned }, T), { skills: 15, mastered: 0, learning: 1 });
    assert.deepEqual(countsIn(CH2, { [current.id]: done, [upNext.id]: learned }, T), { skills: 15, mastered: 1, learning: 1 });
    assert.deepEqual(countsIn(findChapter("ch5"), {}, T), { skills: 15, mastered: 0, learning: 0 });
    assert.equal(countWords({ skills: 15, mastered: 1, learning: 2 }), "1 Mastered, 2 in Progress");
    assert.equal(countWords({ skills: 15, mastered: 0, learning: 0 }), "", "nothing is said where nothing has happened");
  });
});

describe("the card on a chapter is today's own job", () => {
  const PREFS = DEFAULT_PREFERENCES;
  const DAYS = {
    work: [{ [current.id]: learned }, {}, "Your next step"],
    "check-open": [{ [current.id]: { ...passed, check: { openedOn: T, answers: [] } } }, {}, "Your next step"],
    rest: [{ [current.id]: learned }, { prefs: { ...PREFS, days: [1] } }, "Today"],
    test: [{ [current.id]: learned }, { prefs: { ...PREFS, testOn: T } }, "Today"],
    stopped: [{ [current.id]: learned }, { stoppedOn: T }, "Today"],
    "next-skill": [{ [current.id]: passed }, {}, "Today"],
  };
  for (const [kind, [records, more, label]] of Object.entries(DAYS))
    test(kind, () => {
      const job = jobOf(records, more);
      assert.equal(job.kind, kind);
      const card = chapterCard(CH2, job);
      assert.deepEqual([card.heading, card.detail, card.action, card.href, card.skill], [job.heading, job.detail, job.action, job.href, job.skill]);
      assert.equal(card.label, label);
    });
  test("a chapter that doesn't hold today's job sends the child to Today, never to a step", () => {
    const card = chapterCard(findChapter("ch11"), jobOf({ [current.id]: learned }));
    assert.equal(card, null);
  });
  test("Today and Learn ask one place what the job is", () => {
    const files = readdirSync(root, { recursive: true }).map((f) => String(f).replaceAll("\\", "/")).filter((f) => /^(?:app|components|lib)\/.*\.tsx?$/.test(f));
    assert.deepEqual(files.filter((f) => /\btodayJob\(/.test(read(f))).sort(), ["lib/today.ts", "lib/useTodayJob.ts"]);
    for (const f of ["app/(app)/(child)/today/page.tsx", "app/(app)/(child)/learn/page.tsx", "app/(app)/(child)/learn/[chapterId]/page.tsx"]) assert.match(read(f), /useTodayJob\(\)/, f);
  });
  test("the skills are read down one column and then the next", () => assert.deepEqual([1, 2, 14, 15].map(halfOf), [1, 1, 7, 8]));
});

describe("the gold end of a heading", () => {
  test("only the last words are gold, and no word is lost", () => {
    assert.deepEqual(goldEnd("When shall we meet?"), ["When shall we", "meet?"]);
    assert.deepEqual(goldEnd("Hello Anaya! I’m Krama Buddy.", 2), ["Hello Anaya! I’m", "Krama Buddy."]);
    assert.deepEqual(goldEnd("Mastered"), ["", "Mastered"]);
    assert.deepEqual(goldEnd("Go on", 5), ["", "Go on"]);
    for (const l of Object.values(WELCOME)) for (const text of [l.en, l.hi]) assert.equal(goldEnd(fill(text, { name: "Anaya" }), 2).join(" ").trim(), fill(text, { name: "Anaya" }));
  });
});

describe("which pages fill the window", () => {
  test("Today, Learn, a chapter, a skill, its lesson, Welcome, a step, the Buddy, Progress, a Proof Page, the Plan, the Sunday Page, a Recovery Session, the account and Talk to Someone", () => {
    for (const p of ["/today", "/learn", "/learn/ch2", "/skill/x", "/lesson/x", "/welcome", "/step/x", "/buddy", "/progress", "/proof/x", "/plan", "/sunday", "/recovery/x", "/account", "/talk-to-someone"]) assert.ok(isWhole(p), p);
    for (const p of ["/", "/skill", "/lesson", "/learning", "/todays", "/plans", "/proof", "/sundays", "/recovery", "/stepping", "/accounts", "/talk"]) assert.ok(!isWhole(p), p);
  });
  test("no file keeps its own list of them", () => {
    for (const f of ["components/shell/ChildShell.tsx", "components/shell/SampleBar.tsx", "components/shell/TalkToSomeone.tsx", "components/buddy/BuddyDock.tsx"]) {
      assert.match(read(f), /isWhole\(/, f);
      assert.doesNotMatch(read(f), /path === "\/today"/, f);
    }
  });
});

describe("the room a question is asked in", () => {
  const ROOM = ["components/path/Room.tsx", "components/path/PracticeRunner.tsx", "components/path/CheckRunner.tsx"];
  test("every button says what kind it is, so none sends an answer by accident", () => {
    for (const f of ROOM) for (const [tag] of read(f).matchAll(/<button\b[^>]*/g)) assert.match(tag, /type="button"/, `${f}: ${tag}`);
    assert.match(raw("components/ui/Button.tsx"), /type = "button"/, "the shared button is a plain one unless it is told otherwise");
  });
  test("the way to the Buddy beside a question follows the same rule as the round button", () => {
    const dock = read("components/buddy/BuddyDock.tsx");
    assert.equal(dock.match(/BUDDY_BESIDE_CHECKS/g).length, 1, "one rule");
    assert.equal(dock.match(/useBuddyHere\(\)/g).length, 3, "said once, asked by the button and by the link");
    assert.doesNotMatch(read("components/path/Room.tsx"), /BUDDY_BESIDE_CHECKS|mode === "check"/);
  });
  test("nothing that decides a mark has moved", () => {
    const p = read("components/path/PracticeRunner.tsx");
    for (const line of [/if \(isOverZero\(question, value\)\) return setOverZero\(true\);/, /save\(value, true, wrong\.length \+ 1, help !== "none"\);/, /save\(wrong\.at\(-1\)\?\.given \?\? "", false, Math\.max\(wrong\.length, 1\), true\);/, /setHelp\(help === "none" && wrong\.length === 0 \? "hint" : "smaller"\);/]) assert.match(p, line);
    assert.equal(p.match(/noteHelp\(skill\.id, question\.id\)/g).length, 2);
    assert.match(read("components/path/CheckRunner.tsx"), /saveAnswer\(skill\.id, step, \{ questionId: question\.id, given: value, right: markSample\(question, value\)\.right, tries: 1, helped: false \}\)/);
  });
  test("a check shows no picture of the Buddy beside the question", () => assert.doesNotMatch(read("components/path/CheckRunner.tsx").split("function CheckQuestion")[1], /mood=|BuddyFace|BuddyLarge/));
  test("there is a large picture for each face the room shows", () => {
    for (const m of ["ready", "thinking", "proud"]) assert.ok(existsSync(new URL(`assets/look/buddy-large-${m}.webp`, root)), m);
  });
});

describe("words that stay true when a board, a class or a subject is added", () => {
  const NAMES = /\b(?:Maths?(?!\.[a-z])|Mathematics|CBSE|ICSE|Class \d+|fractions?|perimeter|sums?)\b/i;
  test("every line the Buddy says at its own moments, in both languages", () => {
    for (const [key, lines] of Object.entries(LINES)) for (const l of lines) for (const text of [l.en, l.hi]) assert.doesNotMatch(text, NAMES, key);
    for (const [key, l] of Object.entries(WELCOME)) for (const text of [l.en, l.hi]) assert.doesNotMatch(text, NAMES, key);
  });
  test("every plain sentence", () => {
    for (const [key, text] of Object.entries({ ...PLAIN, ...PLAIN_WELCOME })) assert.doesNotMatch(text, NAMES, key);
  });
  const FILES = ["app/(app)/welcome/page.tsx", "app/(app)/(child)/learn/page.tsx", "app/(app)/(child)/learn/[chapterId]/page.tsx", "app/(app)/step/[skillId]/page.tsx", "components/path/FocusFrame.tsx", "components/path/Room.tsx", "components/path/PracticeRunner.tsx", "components/path/CheckRunner.tsx", "components/path/StepDone.tsx", "components/path/MasteredMoment.tsx", "components/PreferencesForm.tsx", "lib/learnView.ts"];
  // The two chapters this outline holds are named to say that it is an outline.
  const OUTLINE = /This outline has skills for[^<]*|In this outline you join at[^<]*|This outline always works on[^<]*/g;
  for (const f of FILES) test(f, () => assert.doesNotMatch(read(f).replace(OUTLINE, "").replace(/<\/?Maths>/g, ""), NAMES));
  test("a check closes help with the questions, and says so", () => {
    const door = read("components/path/CheckRunner.tsx");
    assert.match(door, /Hints and lessons stay closed until your last answer\./);
    assert.match(door, /The Buddy stays with you, but can’t help with the questions\./);
    assert.match(door, /No hints until your last answer\./);
    for (const said of [...LINES["today-check"], ...LINES["hello-check"], ...LINES["end-check-pass"], ...LINES["door-check"]].flatMap((l) => [l.en, l.hi])) assert.doesNotMatch(said, /\b(?:all|every) help\b/i);
    assert.match(PLAIN["end-check-pass"], /with no help on the questions/);
  });
});
