// The Buddy page, the Proof Page and Progress in the new look, 29 Dec 2026.
// The picture never claims more than was proved, two pages never count a chapter
// differently, and a number to call is never on the page without its reply.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pictureOf } from "../../.test-build/lib/buddy.mjs";
import * as path from "../../.test-build/lib/path.mjs";
import { bookOf, begunOf, CARDS } from "../../.test-build/lib/book.mjs";
import { countsIn } from "../../.test-build/lib/learnView.mjs";
import { MOST_BEADS, proofOf } from "../../.test-build/lib/proofView.mjs";
import { CHAPTERS } from "../../.test-build/lib/sample/course.mjs";

const root = new URL("../../", import.meta.url);
const read = (f) => readFileSync(new URL(f, root), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const T = "2026-12-23";
const Y = "2026-12-22";
const ok = (id, on = Y, extra = {}) => ({ questionId: String(id), given: "A", right: true, tries: 1, helped: false, on, ...extra });
const E = path.emptyRecord();
const used = { ...E, start: [ok(1), ok(2)], learnedOn: Y, practise: [ok(3), ok(4), ok(5)], apply: [ok(6)] };
const check = (on, right = true) => ({ openedOn: on, finishedOn: on, answers: [ok(8, on), ok(9, on, { right })] });
const S = {
  wait: { ...used, check: check(Y) },
  again: { ...used, check: check("2026-12-10") },
  notYet: { ...used, check: check(Y, false) },
  faded: { ...used, check: check("2026-12-10"), followup: check(Y, false) },
  mastered: { ...used, check: check("2026-12-15"), followup: check(Y) },
  late: { ...used, check: check("2026-11-12"), followup: check(Y) },
};
const proof = (r) => proofOf(r, T, "Anaya");

describe("the Proof Page shows what was proved and no more", () => {
  test("there is none before a check is finished", () => {
    for (const r of [E, used, { ...used, check: { openedOn: T, answers: [ok(8, T)] } }]) assert.equal(proof(r), null);
  });
  test("gold, the light and the beads", () => {
    const seen = (r) => { const v = proof(r); return [v.firstPassed, v.second?.kind === "done" ? v.second.passed : (v.second?.kind ?? null), v.light, v.beads]; };
    assert.deepEqual(seen(S.wait), [true, "empty", "first", null]);
    assert.deepEqual(seen(S.again), [true, "empty", "first", null]);
    assert.deepEqual(seen(S.notYet), [false, null, null, null], "nothing is gold, and there is no light");
    assert.deepEqual(seen(S.faded), [true, false, "first", null]);
    assert.deepEqual(seen(S.mastered), [true, true, "second", 7]);
    assert.deepEqual(seen(S.late), [true, true, "second", 40]);
    assert.ok(MOST_BEADS < 40, "forty beads can't be counted: a plain line");
  });
  test("a right answer that had help or a second try is not gold", () => {
    for (const x of [{ tries: 2 }, { helped: true }]) assert.equal(proof({ ...used, check: { ...check(Y), answers: [ok(8, Y), ok(9, Y, x)] } }).light, null);
  });
  test("the days are the real ones, in the sentence and in the title", () => {
    assert.match(proof(S.mastered).line, /again 7 days later, on different questions/);
    assert.equal(proof(S.mastered).second.title, "Alone Again, 7 Days Later");
    assert.match(proof(S.late).line, /again 40 days later/);
  });
  test("a part still empty says when it opens, and stops saying it once it has", () => {
    assert.match(proof(S.wait).second.line, /open on 29\u00a0Dec\u00a02026\. This part stays empty until then\./);
    assert.equal(proof(S.again).second.line, "The second check is open now.");
    assert.doesNotMatch(proof(S.again).second.line, /until/);
  });
  test("nothing says the answers are below: they stand beside the words on a laptop", () => assert.doesNotMatch(Object.values(S).map((r) => proof(r).line).join(" "), /\bbelow\b/));
  test("the printed page is the same page, not a second one", () => {
    const page = read("app/(app)/(child)/proof/[skillId]/page.tsx");
    assert.equal(page.match(/<h1/g).length, 1);
    assert.equal(page.match(/view\.line/g).length, 1);
    const css = readFileSync(new URL("app/look.css", root), "utf8");
    assert.match(css, /@page k-proof \{\s*size: A4/);
    // A white tick on a green circle is gone when a printer leaves the circle out.
    assert.match(read("components/path/StepDone.tsx"), /bg-jade-600 text-white print:text-jade-700/);
  });
});

describe("Progress counts the child's own record, for a book of any size", () => {
  const records = { "equivalent-fractions": { ...E, start: [ok(1), ok(2)] }, "perimeter-and-area": S.mastered };
  test("every chapter is a tower and every skill a brick", () => {
    const book = bookOf(records, T);
    assert.deepEqual([book.towers.length, book.rows, book.towers.flatMap((t) => t.blocks).length], [15, 15, 225]);
    assert.equal(book.towers[1].blocks[5], "learning");
    assert.deepEqual([book.towers[10].blocks[0], book.towers[10].mastered], ["mastered", 1]);
    assert.deepEqual(book.counts.map((c) => [c.name, c.count]), [["Mastered", 1], ["Learning", 1], ["Not Started", 223]]);
  });
  test("Learn and Progress say the same of every chapter", () => {
    const { towers } = bookOf(records, T);
    CHAPTERS.forEach((c, i) => {
      const { skills, mastered } = countsIn(c, records, T);
      assert.deepEqual([towers[i].blocks.length, towers[i].mastered], [skills, mastered], c.title);
      assert.ok(c.skills.length === 0 || c.skills.length === c.size, c.title);
    });
  });
  test("a book with other chapters", () => {
    const small = [{ id: "a", number: 1, title: "A", size: 4, skills: [] }, { id: "b", number: 2, title: "B", size: 9, skills: [] }];
    const book = bookOf({}, T, small);
    assert.deepEqual([book.rows, book.towers.map((t) => t.blocks.length)], [9, [4, 9]]);
    assert.deepEqual(book.counts.map((c) => [c.name, c.count]), [["Mastered", 0], ["Not Started", 13]], "Mastered is there at 0");
    assert.equal(bookOf({}, T, []).rows, 1);
  });
  test("what asks for the child comes first", () => {
    const { cards, mastered } = begunOf({ "perimeter-and-area": S.mastered, "equivalent-fractions": S.wait, "c2-s1": S.notYet, "c2-s2": S.again, "c2-s3": { ...E, start: [ok(1), ok(2)] }, gone: S.wait, "c2-s4": E }, T);
    assert.deepEqual(cards.map((c) => c.status), ["ready-again", "not-yet", "learning", "proved-once", "mastered"]);
    assert.deepEqual(mastered, []);
  });
  test("when there are many, Mastered has a list of its own, the newest first, and none is lost", () => {
    const many = Object.fromEntries(CHAPTERS[1].skills.map((s, i) => [s.id, i < CARDS ? S.wait : i === 9 ? S.late : S.mastered]));
    const { cards, mastered } = begunOf({ ...many, "c2-s15": { ...S.mastered, followup: check(T) } }, T);
    assert.equal(cards.length + mastered.length, CHAPTERS[1].skills.length);
    assert.equal(mastered[0].id, "c2-s15");
    assert.ok(mastered.every((m) => m.status === "mastered") && cards.every((m) => m.status !== "mastered"));
  });
  test("nothing begun is nothing invented", () => assert.deepEqual(begunOf({}, T), { cards: [], mastered: [] }));
});

describe("the Buddy page", () => {
  const page = read("app/(app)/(child)/buddy/page.tsx");
  const talk = read("components/buddy/BuddyTalk.tsx");
  test("while a number to call is waiting there is no smile and no big hello, and what was said is open", () => {
    assert.match(page, /const care = helplines\(chat, dangerToday\)\.length > 0/);
    assert.match(page, /useState\(care\)/);
    assert.match(page, /\{care \? null : <BuddyLarge/);
    assert.match(talk, /asHeading = lines\.length \+ old\.length === 0 && numbers\.length === 0/);
  });
  test("an open check keeps old messages closed, however the page is reached", () => {
    assert.match(page, /const old = mode !== "check" && from > 0/);
    assert.match(talk, /const old = before && mode !== "check" \?/);
  });
  test("beside a question it is the same conversation, in its window: one list decides its picture and the numbers (30 Dec)", () => {
    const dock = read("components/buddy/BuddyDock.tsx");
    assert.match(dock, /const numbers = helplines\(chat, dangerToday\);/);
    assert.match(dock, /pictureOf\(numbers, mode === "check", chat\.length > from\)/);
    assert.match(dock, /setBefore\(numbers\.length > 0\)/);
    assert.match(talk, /const numbers = helplines\(chat, dangerToday\);/);
    assert.match(talk, /<CallBlocks numbers=\{numbers\} \/>/);
    assert.equal([...dock.matchAll(/<Buddy(?:Face|Large)\b/g)].length, 3, "the round button's face, and the window's two");
    assert.match(dock, /picture === "small" \? <BuddyFace/);
    assert.match(dock, /large=\{picture === "large"\}/);
    assert.match(dock, /picture=\{large \? <BuddyLarge/);
  });
  test("no picture as soon as a number waits, whatever else is so", () => {
    for (const inCheck of [true, false]) for (const written of [true, false]) assert.equal(pictureOf(["1098"], inCheck, written), "none");
    assert.deepEqual([pictureOf([], true, false), pictureOf([], true, true), pictureOf([], false, true), pictureOf([], false, false)], ["small", "small", "small", "large"]);
  });
});
