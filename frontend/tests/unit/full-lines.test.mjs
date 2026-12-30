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
const LOOK = ALL.find((f) => f.name === "app/look.css").text;
const having = (list, what) => list.filter((f) => what.test(f.text)).map((f) => f.name);

describe("a line is full before the next one begins", () => {
  test("the files are really read", () => {
    assert.ok(ALL.length > 150, String(ALL.length));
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
    assert.deepEqual(inPx, [".k-seven"], "seven small marks on a printed page, and no text");
    // A bubble in a talk is a box of its own, so it may be narrower than the talk.
    const kept = having(CODE, /<(?:p|h[1-6]|li|blockquote|StartLine)\b[^>]*\bmax-w-/);
    assert.deepEqual(kept, ["components/buddy/BuddyTalk.tsx"]);
    assert.equal(CODE.find((f) => f.name === kept[0]).text.match(/max-w-/g).length, 1);
  });
  test("the few things that stay on one line are short, and each has its reason", () => {
    const why = {
      "components/ui/Button.tsx": "a button's label",
      "components/brand/Logo.tsx": "the name of the product",
      "components/public/PublicHeader.tsx": "the name of the product",
      "components/shell/ChildShell.tsx": "the name of the product",
      "components/control/Rail.tsx": "the name of the product",
      "components/path/Maths.tsx": "a fraction, with what touches it",
      "components/control/ControlToday.tsx": "a count",
    };
    assert.deepEqual(having(CODE, /whitespace-nowrap/).sort(), Object.keys(why).sort());
    const rules = [...LOOK.matchAll(/([^{}]+)\{[^{}]*white-space:\s*nowrap[^{}]*\}/g)].map((m) => m[1].trim());
    assert.deepEqual(rules.sort(), [".k-badge", ".k-chosen > a", ".k-mastered-day", ".k-sunday-see", ".k-tower-number", ".k-ways button"]);
  });
});
