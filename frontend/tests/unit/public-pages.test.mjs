// 30 Dec 2026: the nine public pages in the new look. Their words did not change.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WE_KEEP } from "../../.test-build/lib/weKeep.mjs";
import { PUBLIC_PAGES } from "../../.test-build/lib/publicPages.mjs";

const root = new URL("../../", import.meta.url);
const read = (f) => readFileSync(new URL(f, root), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const page = (name) => read(`app/(public)/${name}/page.tsx`);
const PROSE = read("components/public/Prose.tsx");
const TRY = read("components/public/TryRunner.tsx");
const css = read("app/look.css");
const READING = ["safety", "money-promise", "help", "privacy", "terms", "refunds"];

describe("a page to read", () => {
  test("six pages are one shape", () => {
    for (const name of READING) assert.match(page(name), /<Page\b/, name);
    for (const { href } of PUBLIC_PAGES) assert.doesNotMatch(read(`app/(public)${href}/page.tsx`), /max-w-/, href);
  });
  test("its list is made from its parts, so it can't name one that isn't there", () => {
    assert.match(PROSE, /child\.type === Part/);
    assert.match(PROSE, /<Contents of=\{title\} parts=\{parts\} \/>/);
    for (const name of READING) assert.doesNotMatch(page(name), /Contents|parts=/, name);
  });
  test("no two parts of a page have one address", () => {
    const idOf = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    for (const name of READING) {
      const ids = [...page(name).matchAll(/<Part title="([^"]+)"/g)].map((m) => idOf(m[1]));
      assert.ok(ids.length > (name === "help" ? 0 : 2), name);
      assert.equal(new Set([...ids, "main", "menu"]).size, ids.length + 2, name);
      for (const id of ids) assert.match(id, /^[a-z]/, id);
    }
  });
  test("what waits for the lawyer says so, and what isn't settled is still said", () => {
    for (const name of ["safety", "privacy", "terms", "refunds"]) assert.match(page(name), /draft=\{LAWYER\}/, name);
    assert.match(page("money-promise"), /draft="Draft\. These become promises only when the price and the refund rule are settled\."/);
    for (const name of [...READING, "what-you-get"]) assert.match(page(name), /<Undecided>/, name);
    assert.match(PROSE, /Not Decided Yet/);
  });
  test("printed, it is dark words on white", () => {
    const print = css.slice(css.lastIndexOf("@media print"));
    assert.match(print, /\.k-read \{[^}]*background: none;[^}]*color: #000;/);
    assert.match(print, /\.k-read \.k-night-soft \{[^}]*color: #000;/);
  });
});

describe("Safety and Your Child's Data", () => {
  test("shows the same list a parent agrees to, and the same two numbers a child sees", () => {
    assert.match(page("safety"), /<Kept \/>/);
    assert.match(page("safety"), /<Calls small \/>/);
    assert.match(page("safety"), /\{WE_NEVER_ASK\}/);
    for (const { what } of WE_KEEP) assert.ok(!page("safety").includes(what), "typed again: " + what);
  });
});

describe("How It Works and What You Get", () => {
  test("the steps come from the path, and gold is only the two done alone", () => {
    assert.match(page("how-it-works"), /STEPS_FOR_PARENTS\.map/);
    assert.match(page("how-it-works"), /ALONE: readonly StepKey\[\] = \["check", "followup"\]/);
  });
  test("what is open is read from its one list", () => assert.match(page("what-you-get"), /<strong>\{openNow\(\)\}\.<\/strong>/));
});

describe("Try One Skill", () => {
  test("brings no Buddy and nothing of a child's into a public page", () => assert.doesNotMatch(TRY, /components\/buddy|path\/Room"|useHome|BuddyLarge|localStorage/));
  test("marks as it always did", () => {
    assert.match(TRY, /const mark = markSample\(question, value\);\s*if \(mark\.right\) return setSettled\(hinted \? "helped" : "alone"\);/);
    assert.match(TRY, /setHinted\(true\);\s*if \(question\.kind === "choice"\) setValue\(""\);/);
  });
  test("stays closed while a check is open", () => {
    const at = TRY.search(/if \(lock\)\s*return/);
    assert.ok(at > 0 && at < TRY.indexOf("<LessonBody"));
  });
  test("no tick for a question that was shown", () => assert.doesNotMatch(TRY, /k-tick/));
});
