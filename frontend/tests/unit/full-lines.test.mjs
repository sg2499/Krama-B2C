// 30 Dec 2026: text goes to the next line only when the line it is on is full.
// Shailesh saw words going down with plenty of room beside them. What did it was
// evened-out lines, breaks put in by hand, spaces that can't break, and text
// kept narrower than its place. None of them comes back.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, relative } from "node:path";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const files = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : [join(ROOT, dir, f.name)]));
const ALL = ["app", "components", "lib"].flatMap(files).filter((f) => /\.(css|tsx?)$/.test(f)).map((f) => ({ name: relative(ROOT, f).replaceAll("\\", "/"), text: readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "") }));
const CODE = ALL.filter((f) => f.name.endsWith(".tsx"));
const STYLES = ALL.filter((f) => f.name.endsWith(".css"));
const LOOK = STYLES.map((f) => f.text).join("\n");
const having = (list, what) => list.filter((f) => what.test(f.text)).map((f) => f.name);

describe("a line is full before the next one begins", () => {
  test("the files are really read", () => {
    assert.ok(ALL.length > 150, String(ALL.length));
    assert.deepEqual(STYLES.map((f) => f.name).sort(), ["app/control.css", "app/globals.css", "app/look.css"]);
    assert.ok(LOOK.length > 50000);
  });
  test("nothing evens lines out", () => assert.deepEqual(having(ALL, /text-wrap|text-balance|text-pretty/), []));
  test("no line is broken by hand", () => assert.deepEqual(having(CODE, /<br\b/), []));
  test("no space is made unbreakable, but in a date in the middle of a sentence", () => {
    const dates = ["app/(app)/(child)/progress/page.tsx", "lib/proofView.ts"];
    assert.deepEqual(having(ALL, /&nbsp;|\\u00a0|\u00a0/i).sort(), dates);
    for (const f of dates) assert.deepEqual(ALL.find((x) => x.name === f).text.match(/.*\\u00a0.*/g).map((l) => /formatDay\(\w+\)\.replaceAll\(" ", "\\u00a0"\)/.test(l)), [true], f);
  });
  test("no text is kept narrower than its place", () => {
    assert.deepEqual(having(ALL, /max-w-prose|max-w-\[[\d.]+(?:em|ch|px)\]|max-width:\s*[\d.]+(?:em|ch)\b/), []);
    const inPx = [...LOOK.matchAll(/([^{}]+)\{[^{}]*max-width:\s*[\d.]+px[^{}]*\}/g)].map((m) => m[1].trim());
    assert.deepEqual(inPx.sort(), [".k-seven", ".kc-pips i"], "small marks, and no text");
    assert.deepEqual(having(CODE, /<(?:p|h[1-6]|li|blockquote|StartLine)\b[^>]*\bmax-w-/), []);
  });
  test("a column of a table may have a width, and no other text of Control's", () => {
    const css = STYLES.find((f) => f.name === "app/control.css").text;
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, , body]) => /(?<![-\w])width:\s*[\d.]+(?:rem|%|px|ch|em)/.test(body)).map(([, name, body]) => `${name.trim()} ${/(?<![-\w])width:\s*([^;]+)/.exec(body)[1]}`);
    const text = rules.filter((r) => !/::(?:before|after) |^\.kc-table 100%$/.test(r)).sort();
    assert.deepEqual(text, [".kc-chapters .kc-chapter 32%", ".kc-chapters .kc-measured 26%", ".kc-course .kc-table 100%", ".kc-course-name 32%", ".kc-finder:has(.kc-find) 25rem", ".kc-long 100%", ".kc-open 100%", ".kc-pager button 48px", ".kc-queue button 100%", ".kc-rail 258px", ".kc-when 10rem", ".kc-when-who 14.5rem", ":is(.kc-when, .kc-when-who) + th 33%"].sort());
  });
  test("the few things that stay on one line are short, and each has its reason", () => {
    const why = {
      "components/ui/Button.tsx": "a button's label",
      "components/brand/Logo.tsx": "the name of the product",
      "components/public/PublicHeader.tsx": "the name of the product",
      "components/shell/ChildShell.tsx": "the name of the product",
      "components/home/Top.tsx": "the name of the product",
      "components/control/Rail.tsx": "the name of the product",
      "components/path/Maths.tsx": "a fraction, with what touches it",
      "components/control/ControlToday.tsx": "a count",
    };
    assert.deepEqual(having(CODE, /whitespace-nowrap/).sort(), Object.keys(why).sort());
    const rules = [...LOOK.matchAll(/([^{}]+)\{[^{}]*white-space:\s*nowrap[^{}]*\}/g)].map((m) => m[1].trim());
    assert.deepEqual(rules.sort(), [".k-badge", ".k-chosen > a", ".k-mastered-day", ".k-sunday-see", ".k-tower-number", ".k-ways button", ".kc-named-numbers thead th", ".kc-table thead th", ".kc-when-who > p:first-child"]);
  });
  test("a column's head is never on two lines beside empty space (the real course, 30 Dec)", () => {
    const css = STYLES.find((f) => f.name === "app/control.css").text;
    assert.match(css, /@media \(width >= 60rem\) \{\s*\.kc-table thead th \{\s*white-space: nowrap;/);
    const courses = ALL.find((f) => f.name === "components/desk/Courses.tsx").text;
    assert.match(courses, /<div className="kc-named-numbers">\s*<Table label=\{title\}/);
    assert.match(courses, /<div className="kc-chapters">\s*<Table label=\{name\}/);
    assert.match(css, /@container \(width < 48rem\) \{\s*\.kc-named-numbers/);
    assert.match(css, /@container \(width < 62rem\) \{\s*\.kc-chapters/);
  });
  test("a change that waits has the whole line for its words, not the strip beside its button", () => {
    assert.match(STYLES.find((f) => f.name === "app/control.css").text, /\.kc-fact-acts:has\(dd > p\) \{\s*grid-template-columns: 116px minmax\(0, 1fr\);/);
  });
  test("a short tag of our own is never broken in the middle of a word", () => {
    assert.match(STYLES.find((f) => f.name === "app/control.css").text, /\.kc-tag \{[^}]*overflow-wrap: normal;/);
  });
});
