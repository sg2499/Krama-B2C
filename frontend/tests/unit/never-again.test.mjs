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
    const allowed = /https:\/\/(?:wa\.me\/|\$\{process\.env\.VERCEL_URL\})|http:\/\/localhost:3000|https:\/\/(?:control\.)?home\.zetta-metrics\.com/g;
    const found = SOURCE.filter((f) => /https?:\/\//.test(code[f].replace(allowed, "")));
    assert.deepEqual(found, []);
  });
  test("nothing is written to the console, where a child's words could end up (A-038)", () => none(/console\.(?:log|error|warn|info)/, "no logging"));
  test("the browser's storage is touched in three places only (B11)", () => {
    assert.deepEqual(SOURCE.filter((f) => /localStorage|sessionStorage|document\.cookie/.test(code[f])).sort(), ["components/control/ControlStore.tsx", "components/public/useKept.ts", "lib/store.tsx"]);
    assert.doesNotMatch(code["components/public/useKept.ts"], /setItem|removeItem|clear\(/, "a public page only reads");
  });
  test("Krama's side only reads the child's record, and the child's side only reads the Buddy's switch from Krama's", () => {
    const writes = [...code["components/control/ControlStore.tsx"].matchAll(/(?:setItem|removeItem)\(([^,)]+)/g)].map(([, key]) => key);
    assert.deepEqual(writes, ["CONTROL_KEY"]);
    assert.doesNotMatch(code["components/control/ControlStore.tsx"], /\.clear\(/);
    assert.deepEqual(SOURCE.filter((f) => /CONTROL_KEY|krama-control/.test(code[f])).sort(), ["components/control/ControlStore.tsx", "lib/forEveryone.ts", "lib/store.tsx"]);
    // The child's side takes one answer from Krama's record, and writes only its own.
    assert.deepEqual([...code["lib/store.tsx"].matchAll(/(?:setItem|removeItem|clear)\(([^,)]*)/g)].map(([, key]) => key), ["KEY", "KEY"]);
    assert.deepEqual([...code["lib/store.tsx"].matchAll(/.*CONTROL_KEY.*/g)].map(([line]) => line.trim()), ['import { CONTROL_KEY, buddyForEveryone } from "./forEveryone";', "return buddyForEveryone(window.localStorage.getItem(CONTROL_KEY));"]);
  });
  const isDesk = (f) => /^(?:app|components|lib)\/desk\//.test(f);
  const isControl = (f) => /^(?:app|components|lib)\/control\/|^lib\/sample\/families\.ts$/.test(f) || isDesk(f);
  test("no child's or parent's page loads any of Krama Control, or links to it", () => {
    const pages = SOURCE.filter((f) => /^app\/(?:\(app\)|\(public\)|home\/|[^/]+$)/.test(f) && f.endsWith(".tsx"));
    assert.ok(pages.length > 40);
    for (const page of pages) for (const f of reach(page)) assert.ok(!isControl(f), `${page} loads ${f}`);
    for (const f of SOURCE.filter((f) => !isControl(f))) assert.doesNotMatch(code[f], /["'`]\/(?:control|desk)/, f);
  });
  test("Krama Control never loads the child's store, which writes", () => {
    const pages = SOURCE.filter((f) => /^app\/(?:control|desk)\//.test(f));
    assert.ok(pages.length > 20);
    for (const page of pages) for (const f of reach(page)) assert.notEqual(f, "lib/store.tsx", page);
  });
  test("the real Krama Control loads nothing of the outline's: no invented family, no record kept in the browser", () => {
    const pages = SOURCE.filter((f) => f.startsWith("app/desk/") && f.endsWith("page.tsx"));
    assert.ok(pages.length > 6);
    for (const page of pages)
      for (const f of reach(page)) assert.ok(!/^lib\/(?:control|sample)\//.test(f) && !["components/control/ControlStore.tsx", "lib/forEveryone.ts", "lib/kept.ts"].includes(f), `${page} loads ${f}`);
  });
  test("a family's real pages load nothing of the outline's: no invented child, no store, no Buddy, nothing kept in the browser", () => {
    const pages = SOURCE.filter((f) => f.startsWith("app/home/"));
    assert.ok(pages.filter((f) => f.endsWith("page.tsx")).length > 5);
    for (const page of pages)
      for (const f of reach(page)) {
        assert.ok(!/^lib\/(?:control|sample|desk)\/|^components\/(?:buddy|control|desk)\//.test(f) && !["lib/store.tsx", "lib/talk.ts", "lib/buddy.ts", "lib/kept.ts", "lib/forEveryone.ts", "components/public/useKept.ts"].includes(f), `${page} loads ${f}`);
        assert.doesNotMatch(code[f], /localStorage|sessionStorage|document\.cookie|["'` ]kc-/, `${page} loads ${f}`);
      }
  });
  test("Talk to Someone asks our server nothing, and no sign-in can stand in front of it", () => {
    const reached = reach("app/home/talk-to-someone/page.tsx");
    for (const f of ["lib/ask.ts", "lib/home/ask.ts", "lib/faults.ts", "components/home/Home.tsx"]) assert.ok(!reached.has(f), f);
    for (const f of reached) assert.doesNotMatch(code[f], /fetch\(/, f);
    // The way there is on the sign-in itself too, over a page that waits below.
    assert.match(code["components/home/SignIn.tsx"], /<TalkWords \/>/);
  });
  test("a password is typed in three places of Krama's side, never in its outline, and nobody who works at Krama is named", () => {
    const asks = SOURCE.filter((f) => isControl(f) && /PasswordField|type="password"/.test(code[f])).sort();
    assert.deepEqual(asks, ["components/desk/FirstTime.tsx", "components/desk/SignIn.tsx", "components/desk/YourSignIn.tsx"]);
    assert.match(code["lib/control/record.ts"], /who: "Krama Admin"/);
  });
  test("a second tab can't wipe out the first one's answers (A-002, R6-1)", () => assert.match(code["lib/store.tsx"], /addEventListener\("storage"/));
  test("Talk to Someone says only what we control: our web host keeps its own short list (NEW-B2C-27)", () => {
    none(/keeps? no note/, "Krama is not told that it was opened");
    assert.match(text["lib/plain.ts"], /Krama is not told that you opened this\./);
    assert.match(text["app/(public)/safety/page.tsx"], /Krama is not told that it was opened\./);
  });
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
