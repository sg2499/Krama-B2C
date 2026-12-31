// 31 Dec 2026: "the structuring, alignment and spacing need to be top notch". A
// page is its title, one line under it, and one flat white sheet with the same
// two edges. No sentence stands loose beside a title or a list.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const read = (f) => readFileSync(new URL(f, root), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const under = (dir) => readdirSync(new URL(dir, root)).filter((f) => f.endsWith(".tsx")).map((f) => `${dir}/${f}`);
const CONTROL = ["components/control", "components/desk"].flatMap(under);
const PUBLIC = ["safety", "money-promise", "privacy", "terms", "refunds", "help", "what-you-get"].map((p) => `app/(public)/${p}/page.tsx`);
const LOOK = read("app/look.css");
const rule = (name) => LOOK.slice(LOOK.indexOf(`\n${name} {`)).match(/\{([^}]*)\}/)[1];

describe("a sheet is flat", () => {
  test("nothing that is read or worked in stands as a block", () => {
    for (const f of [...CONTROL, ...PUBLIC, "components/public/Prose.tsx", "components/public/TryRunner.tsx", "app/(app)/(child)/account/page.tsx"]) assert.doesNotMatch(read(f), /k-stand|k-gate-end/, f);
  });
  test("a block stands only where it is the picture", () => {
    const all = ["app/(public)", "app/(app)"].flatMap(function walk(d) { return readdirSync(new URL(d, root), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : e.name.endsWith(".tsx") ? [`${d}/${e.name}`] : [])); });
    assert.deepEqual([...all, ...["buddy", "public", "path", "learn", "shell", "ui", "week"].flatMap((d) => { try { return under(`components/${d}`); } catch { return []; } })].filter((f) => /\bk-stand\b/.test(read(f))).sort(), ["app/(public)/how-it-works/page.tsx", "components/buddy/CallButtons.tsx"]);
  });
  test("Today's and joining's own card keeps its look", () => {
    assert.equal(LOOK.match(/\n\.k-sheet \{/g).length, 1);
    assert.match(rule(".k-sheet"), /border-radius: 28px;/);
    assert.match(rule(".k-flat"), /border-radius: 20px;[\s\S]*overflow: clip;/);
  });
});

describe("one line about a page, and it is under the title", () => {
  // At 1536 the line holds about 130 letters, and 87 beside a box to search in.
  const said = (f, name) => [...read(f).matchAll(new RegExp(`${name}(?:="([^"]*)"|: "([^"]*)")`, "g"))].map((m) => m[1] ?? m[2]);
  test("every fixed one is short enough for one line of a laptop", () => {
    const all = [...CONTROL, ...PUBLIC].flatMap((f) => said(f, "lead").map((line) => ({ f, line })));
    assert.ok(all.length >= 20, String(all.length));
    for (const { f, line } of all) assert.ok(line.length <= 126, `${line.length} ${f}: ${line}`);
  });
  test("no line is put to the right of its title", () => {
    assert.doesNotMatch(LOOK, /\.k-line \{[^}]*grid-column: 8/);
    assert.match(read("components/public/Prose.tsx"), /<h1>\{title\}<\/h1>\s*\{lead \? <p/);
    assert.match(read("components/control/Look.tsx"), /<h1 className="kc-title">\{title\}<\/h1>\s*\{lead \? <div className="kc-lead">/);
  });
});

test("the real course: both numbers stand in their own columns, and the totals over them", () => {
  const page = read("components/desk/Courses.tsx");
  for (const name of ["Skills With Enough Questions", "Without Moving a Question", "Questions in Use", "Chapters Open"]) assert.match(page, new RegExp(`name: "${name}", total:`), name);
  assert.match(page, /name: "Chapters Open", total: count\(chapters\.filter\(\(c\) => c\.isOpen\)\.length\), of: count\(chapters\.length\)/, "counted, never written");
});
