// What the end-to-end scan of 23 Dec 2026 (15:05) found, one test for each rule that changed.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import * as buddy from "../../.test-build/lib/buddy.mjs";
import * as dates from "../../.test-build/lib/dates.mjs";
import * as path from "../../.test-build/lib/path.mjs";
import { CHIPS } from "../../.test-build/lib/chips.mjs";
import { LINES } from "../../.test-build/lib/lines.mjs";
import * as lines from "../../.test-build/lib/lines.mjs";
import { readMessage } from "../../.test-build/lib/listening.mjs";
import { learnerFrom } from "../../.test-build/lib/memory.mjs";
import * as day from "../../.test-build/lib/today.mjs";
import { planWeek } from "../../.test-build/lib/week.mjs";
import { CHAPTERS, TITLES } from "../../.test-build/lib/sample/course.mjs";
import { DEFAULT_PREFERENCES } from "../../.test-build/lib/sample/family.mjs";

/** Every suggestion there is: the general ones, and each skill's own. */
const ALL_CHIPS = [...Object.values(CHIPS), ...CHAPTERS.flatMap((c) => c.skills).flatMap((s) => (s.content?.canAsk ? [{ english: [s.content.canAsk.english], hinglish: [s.content.canAsk.hinglish] }] : []))];

const T = "2026-12-23"; // a Wednesday
const Y = { on: "2026-12-22" };
const BOTH = ["english", "hinglish"];
const current = { id: "equivalent-fractions", title: "Equivalent Fractions" };
const upNext = { id: "c2-s7", title: "Generate Equivalent Fractions" };
const ok = (id, extra = {}) => ({ questionId: id, given: "A", right: true, tries: 1, helped: false, on: T, ...extra });
const at = {
  start: path.emptyRecord(),
  learn: { ...path.emptyRecord(), start: [ok(1), ok(2)] },
  // Each sitting begins the day after the one before it ended.
  practise: { ...path.emptyRecord(), start: [ok(1, Y), ok(2, Y)], learnedOn: "2026-12-22" },
  apply: { ...path.emptyRecord(), start: [ok(1), ok(2)], learnedOn: T, practise: [ok(3), ok(4), ok(5)] },
  fix: { ...path.emptyRecord(), start: [ok(1), ok(2)], learnedOn: T, practise: [ok(3), ok(4, { tries: 2 }), ok(5)], apply: [ok(6)] },
  check: { ...path.emptyRecord(), start: [ok(1, Y), ok(2, Y)], learnedOn: "2026-12-22", practise: [ok(3, Y), ok(4, Y), ok(5, Y)], apply: [ok(6, Y)] },
};
const learner = (record) => learnerFrom({ records: { [current.id]: record }, titles: TITLES, currentId: current.id, today: T, prefs: DEFAULT_PREFERENCES });
const base = { mode: "open", name: "Anaya", learner: learner(at.start), recent: [] };
const child = (text) => ({ from: "child", text });

describe("the Call buttons stay in reach", () => {
  const { helplines } = buddy;
  const from = (r) => ({ from: "buddy", text: r.text, tone: r.tone });
  test("every reply that gives a helpline offers it, in both languages", () => {
    const rows = buddy.everyReply().filter((r) => /1098|112/.test(`${r.en} ${r.hi}`));
    assert.ok(rows.length >= 6);
    for (const r of rows)
      for (const text of [r.en, r.hi].filter(Boolean)) {
        const numbers = helplines([child("x"), { from: "buddy", text, tone: r.tone }]);
        assert.deepEqual(numbers, ["1098", "112"].filter((n) => text.includes(n)).sort((a, b) => text.indexOf(a) - text.indexOf(b)), `${r.key}: ${text}`);
        if (r.tone === "danger") assert.ok(numbers.includes("112"), r.key);
      }
  });
  test("they stay through the next short messages, 112 with them", () => {
    for (const language of BOTH) {
      const chat = [child("papa beats me"), from(buddy.buddyReply("papa beats me", { ...base, language }))];
      chat.push(child("ok"), from(buddy.buddyReply("ok", { ...base, language, afterDanger: true })));
      assert.deepEqual(helplines(chat), ["1098", "112"], language);
    }
  });
  test("they go once the talk has moved on, and never come from what a child typed", () => {
    const moved = [child("I am sad"), from(buddy.buddyReply("I am sad", { ...base, language: "english" }))];
    for (let i = 0; i < 3; i++) moved.push(child("hello"), { from: "buddy", text: "Hi Anaya!", tone: "about" });
    assert.deepEqual(helplines(moved), []);
    assert.deepEqual(helplines([child("what is 1098 + 2"), { from: "buddy", text: "What did you try first?", tone: "steer" }]), []);
    assert.deepEqual(helplines([]), []);
  });
});

describe("Today, the plan and the Buddy name the same work", () => {
  const plan = (record) => planWeek({ today: T, prefs: DEFAULT_PREFERENCES, records: { [current.id]: record }, current, upNext: [upNext], titles: TITLES });
  const job = (record) => day.todayJob({ today: T, prefs: DEFAULT_PREFERENCES, records: { [current.id]: record }, current, upNext, titles: TITLES, stoppedOn: null });
  const expected = { start: "Starting Check and Lesson", learn: "Learn", practise: "Practise and Apply", apply: "Apply", fix: "Fix", check: "Check Alone" };
  test("the plan names every step of the sitting that is still to do", () => {
    for (const [step, title] of Object.entries(expected)) assert.equal(plan(at[step])[0].title, `Equivalent Fractions: ${title}`, step);
  });
  test("Today opens with the first of them", () => {
    for (const [step, title] of Object.entries(expected)) assert.ok(title.startsWith(job(at[step]).heading), step);
  });
  test("the lesson is named on the first day, and Today says it is still to come", () => {
    assert.match(job(at.start).note, /lesson/i);
    assert.match(job(at.practise).note, /daily life/i);
    for (const step of ["start", "practise"]) assert.doesNotMatch(job(at[step]).note, /one job/, step);
    for (const step of ["learn", "apply", "fix", "check"]) assert.match(job(at[step]).note, /one job/, step);
  });
  test("asked what to do now, the Buddy does not leave the second part out", () => {
    for (const language of BOTH) {
      const say = (step) => buddy.buddyReply(language === "english" ? "What should I do now?" : "Ab kya karna hai?", { ...base, language, learner: learner(at[step]) }).text;
      assert.match(say("start"), /Starting Check.*Learn/);
      assert.match(say("practise"), /Practise.*Apply/);
      assert.doesNotMatch(say("apply"), /Practise|Fix/);
    }
    assert.doesNotMatch(buddy.buddyReply("What should I do now?", { ...base, language: "english" }).text, /only job/);
  });
});

describe("the date of a test cannot be misread", () => {
  test("it is said back in words", () => {
    assert.equal(dates.formatDayFull("2027-01-05"), "Tuesday, 5 January 2027");
    assert.equal(day.testInWords("2027-01-05", T), "Tuesday, 5 January 2027. That is 13 days from today.");
    assert.equal(day.testInWords("2026-12-24", T), "Thursday, 24 December 2026. That is tomorrow.");
    assert.equal(day.testInWords(T, T), "Wednesday, 23 December 2026. That is today.");
  });
  test("a day that has gone is not counted backwards", () => {
    assert.equal(day.testInWords("2026-12-20", T), "Sunday, 20 December 2026 has already passed. Choose a day from today on.");
    assert.equal(day.testInWords(null, T), null);
  });
});

describe("what a child can tap", () => {
  test("no two buttons in one place say the same thing, and both languages offer the same", () => {
    for (const [place, words] of Object.entries(CHIPS)) {
      for (const language of BOTH) assert.equal(new Set(words[language]).size, words[language].length, place);
      assert.equal(words.english.length, words.hinglish.length, place);
      words.english.forEach((chip, i) => assert.equal(readMessage(words.hinglish[i]), readMessage(chip), `${place}: ${chip} / ${words.hinglish[i]}`));
    }
  });
  test("one English button is one Hinglish button, wherever it appears", () => {
    const pairs = new Map();
    for (const words of ALL_CHIPS) words.english.forEach((chip, i) => pairs.set(chip, new Set([...(pairs.get(chip) ?? []), words.hinglish[i]])));
    for (const chip of ["What if I get it wrong?"]) assert.deepEqual([...pairs.get(chip)], ["Galat ho gaya toh?"]);
  });
  test("worry about a wrong answer is worry; having one is not", () => {
    for (const m of ["Galat ho gaya toh?", "galat ho gayi to", "agar galat ho jaye toh"]) assert.equal(readMessage(m), "nervous", m);
    for (const m of ["mera jawab galat ho gaya", "yeh galat hai"]) assert.notEqual(readMessage(m), "nervous", m);
    assert.equal(readMessage("chacha galat tarah se touch karte hain"), "harm");
  });
});

describe("the Buddy's own words", () => {
  test("no line uses another company's slogan", () => {
    for (const l of [...Object.values(LINES).flat(), ...buddy.everyReply()]) assert.doesNotMatch(l.en, /\bto stick\b|\bsticks\b/i, l.en);
  });
  test("the welcome is there in both languages, and says it is an AI in both", () => {
    const { WELCOME } = lines;
    for (const [key, l] of Object.entries(WELCOME)) {
      assert.ok(l.en && l.hi && l.en !== l.hi, key);
      assert.doesNotMatch(l.hi, /\b(?:karta|karti|sakta|sakti|sakte|sakti|chahte|rahe|rahi) (?:hoon|ho)\b/i, key);
    }
    assert.match(WELCOME.ai.en, /AI, not a person/);
    assert.match(WELCOME.ai.hi, /AI hoon, insaan nahi/);
    assert.match(WELCOME.parents.hi, /padh sakte hain/);
  });
});
