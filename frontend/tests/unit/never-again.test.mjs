// The faults the school version had to fix, held shut here by a script. The full
// list, with the phase each one belongs to, is claude/B2C_NEVER_AGAIN_23DEC.md.
// The label after each test is the school version's own number for the fault.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const files = (dir) =>
  readdirSync(join(ROOT, dir), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && /\.(ts|tsx|css)$/.test(e.name))
    .map((e) => relative(ROOT, join(e.parentPath, e.name)).split(sep).join("/"));
const SOURCE = ["app", "components", "lib"].flatMap(files);
const text = Object.fromEntries(SOURCE.map((f) => [f, readFileSync(join(ROOT, f), "utf8")]));
/** The code without its comments, so a comment may name what is not allowed. */
const code = Object.fromEntries(Object.entries(text).map(([f, t]) => [f, t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1")]));
const none = (pattern, why, skip = []) => {
  const found = SOURCE.filter((f) => !skip.includes(f) && pattern.test(code[f]));
  assert.deepEqual(found, [], why);
};
/** Every file a page loads, followed through its imports. */
function reach(entry, seen = new Set()) {
  if (seen.has(entry)) return seen;
  seen.add(entry);
  for (const [, spec] of code[entry].matchAll(/(?:from|import)\s+"([^"]+)"/g)) {
    const base = spec.startsWith("@/") ? spec.slice(2) : spec.startsWith(".") ? join(dirname(entry), spec).split(sep).join("/") : null;
    const hit = base && [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`, base].find((f) => f in code);
    if (hit) reach(hit, seen);
  }
  return seen;
}

describe("faults the school version had, kept out of Krama Home", () => {
  test("the scan really reads the code", () => assert.ok(SOURCE.length > 60 && text["app/layout.tsx"].length > 100));
  test("no date is written by the device's own habits (A-044, NEW-P4B5-3)", () => none(/toLocale(Date|Time)?String|Intl\./, "use lib/dates.ts"));
  test("no percentage is worked out by rounding (A-010, A-040)", () => none(/toFixed|Math\.round\([^)]*\*\s*100/, "say how many, or round down in one place"));
  test("no raw error reaches a person (slice 2)", () => none(/\{\s*(?:error|err|e)\.(?:message|stack|digest)|String\((?:error|err)\)/, "write a sentence instead"));
  test("the board is written ICSE (A-048)", () => none(/CISCE/, "ICSE on screen"));
  test("nothing promises a thing that isn't there (A-049)", () => none(/coming soon/i, "say what is open, and what isn't"));
  test("no text is put in the page as HTML (security review)", () => none(/dangerouslySetInnerHTML|innerHTML\s*=/, "plain text only"));
  test("nothing is loaded from another company's address (B9)", () => {
    const allowed = /https:\/\/(?:wa\.me\/|\$\{process\.env\.VERCEL_URL\})|http:\/\/localhost:3000/g;
    const found = SOURCE.filter((f) => /https?:\/\//.test(code[f].replace(allowed, "")));
    assert.deepEqual(found, []);
  });
  test("nothing is written to the console, where a child's words could end up (A-038)", () => none(/console\.(?:log|error|warn|info)/, "no logging"));
  test("the browser's storage is touched in two places only (B11)", () => {
    assert.deepEqual(SOURCE.filter((f) => /localStorage|sessionStorage|document\.cookie/.test(code[f])).sort(), ["components/public/useKept.ts", "lib/store.tsx"]);
    assert.doesNotMatch(code["components/public/useKept.ts"], /setItem|removeItem|clear\(/, "a public page only reads");
  });
  test("a second tab can't wipe out the first one's answers (A-002, R6-1)", () => assert.match(code["lib/store.tsx"], /addEventListener\("storage"/));
  test("every page names itself in the browser tab", () => {
    for (const page of SOURCE.filter((f) => /\/page\.tsx$/.test(f))) {
      const layout = page.replace(/page\.tsx$/, "layout.tsx");
      assert.ok([page, layout].some((f) => /export const metadata|generateMetadata/.test(code[f] ?? "")), page);
    }
  });
  test("a parent's page loads no store, no Buddy talk and no whole course", () => {
    for (const page of SOURCE.filter((f) => f.startsWith("app/(public)/")))
      for (const f of reach(page)) assert.ok(!["lib/store.tsx", "lib/buddy.ts", "lib/sample/course.ts"].includes(f), `${page} loads ${f}`);
  });
  test("a parent's browser is never sent the course file, only what is on the page", () => {
    const client = SOURCE.filter((f) => f.startsWith("components/public/") && /^"use client"/.test(text[f].trimStart()));
    assert.ok(client.length >= 4);
    for (const c of client) for (const f of reach(c)) assert.ok(!["lib/public.ts", "lib/sample/questions.ts"].includes(f), `${c} loads ${f}`);
  });
});
