// The families' real pages: what they say, and how they ask the server.
import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { NO_ANSWER, NOT_KNOWN, ask, isOtherChild, isSignedOut } from "../../.test-build/lib/home/ask.mjs";
import { isSignedOut as isStaffOut } from "../../.test-build/lib/desk/ask.mjs";
import { chapterOf, daysInWords, subjectLine, testStrip, toSend } from "../../.test-build/lib/home/child.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (...at) => readFileSync(join(ROOT, ...at), "utf8");
const maths = { courseId: 1, subject: "Mathematics", chapterId: 12, testOn: "2027-01-15", chapters: [{ id: 11, number: 1, title: "One" }, { id: 12, number: 2, title: "Parts of a Whole" }] };
const real = globalThis.fetch;
afterEach(() => { globalThis.fetch = real; });

describe("how a family's page asks", () => {
  const answers = (status, body) => {
    const asked = [];
    globalThis.fetch = async (url, init) => {
      asked.push([url, init]);
      return { ok: status < 400, status, json: async () => body };
    };
    return asked;
  };
  test("every question says which child its page was opened for, but \"who is here\" and signing in", async () => {
    const asked = answers(200, { id: "a" });
    await ask("a-child", "POST", "/api/child/choices", { days: [1] });
    await ask(null, "GET", "/api/child/me");
    assert.equal(asked[0][1].headers["X-Krama-Child"], "a-child");
    assert.equal(asked[0][1].headers["X-Krama-Home"], "1");
    assert.equal(asked[0][1].credentials, "include");
    assert.ok(!("X-Krama-Child" in asked[1][1].headers));
    const gate = ["Home.tsx", "SignIn.tsx"].map((f) => read("components/home", f)).join("");
    assert.deepEqual([...gate.matchAll(/ask<\w+>\(null, "(\w+)", "([^"]+)"/g)].map((m) => `${m[1]} ${m[2]}`), ["GET /api/child/me", "POST /api/child/sign-in"]);
  });
  test("no answer has a child's sentence, and a lost save says it may not be saved", async () => {
    globalThis.fetch = async () => { throw new TypeError("offline"); };
    assert.deepEqual(await ask("a", "GET", "/x"), { ok: false, refusal: NO_ANSWER });
    assert.deepEqual(await ask("a", "POST", "/x", {}), { ok: false, refusal: NOT_KNOWN });
    for (const r of [NO_ANSWER, NOT_KNOWN]) assert.ok(!isSignedOut(r) && !isOtherChild(r) && !/server|Control/i.test(r.message));
  });
  test("the page waits under the sign-in for a child's own codes, all of them and no other", () => {
    const words = [...read("../backend/app/errors.py").matchAll(/"(\w+)": Words\(\s*(\d+),\s*(None|")/g)];
    assert.ok(words.length > 40);
    for (const [, code, status, family] of words) {
      const r = { code, message: "" };
      assert.equal(isSignedOut(r), status === "401" && family !== "None", code);
      if (status === "401") assert.ok(isSignedOut(r) || isStaffOut(r), code);
      assert.equal(isOtherChild(r), code === "OTHER_CHILD", code);
    }
  });
});

describe("when a sign-in ends", () => {
  const gate = read("components/home/Home.tsx");
  test("only a question the server refused is asked again, and only for the same child", () => {
    assert.match(gate, /if \(!isSignedOut\(answer\.refusal\)\) return answer;\s*cover\(\{ is: "out"/);
    assert.match(gate, /if \(mine\.current && mine\.current !== who\.id\) return cover\(\{ is: "other" \}\);\s*mine\.current = who\.id;/);
    assert.match(gate, /if \(mine\.current && mine\.current !== who\.id\) openAfresh\("\/today"\);\s*else open\(who\);/);
  });
  test("another child, and signing out, start from a whole new load, and nothing is left for Back to show", () => {
    assert.match(gate, /openAfresh = useCallback\([^]*?mine\.current = null;\s*waiting\.current = \[\];\s*flushSync\(\(\) => \{\s*setMe\(null\);[^]*?\}\);\s*window\.location\.assign\(to\);/);
    assert.match(gate, /if \(!e\.persisted\) return;\s*flushSync\(\(\) => setNow\(\{ is: "opening" \}\)\);\s*void refresh\(\);/);
    assert.equal([...gate.matchAll(/window\.location/g)].length, 1);
  });
});

describe("what these pages may say", () => {
  test("the button Welcome speaks of is in the bar, and every family page has the bar", () => {
    assert.match(read("lib/plain.ts"), /This button is on every screen/);
    assert.match(read("components/home/Top.tsx"), /\{talk \? <TalkButton fills \/> : null\}/);
    for (const f of ["components/home/Home.tsx", "components/home/SignIn.tsx", "components/home/Shell.tsx", "components/home/Plain.tsx"]) assert.match(read(f), /<Top(?: \/)?>/, f);
    assert.match(read("app/home/talk-to-someone/page.tsx"), /<Top talk=\{false\} \/>/);
    for (const f of ["app/home/error.tsx", "app/home/not-found.tsx"]) assert.match(read(f), /<Plain /, f);
  });
  test("nothing is called saved while a page waits, or when nothing opened", () => {
    assert.match(read("components/home/SignIn.tsx"), /say=\{waits \? \["Your page is", "waiting\."\] : undefined\}/);
    const stopped = [...read("components/home/Home.tsx").matchAll(/<Stopped [^\n]*/g)].map(([l]) => l);
    assert.equal(stopped.length, 2);
    for (const l of stopped) assert.match(l, / say=\{\[/);
  });
});

describe("a brother or sister at the same phone", () => {
  test("whoever finds another child signed in can sign them out, before the first question too", () => {
    for (const f of ["Today", "Welcome"]) assert.match(read(`components/home/${f}.tsx`), /<NotMe \/>/, f);
    // Under the hello, and not under a question that is being answered.
    assert.match(read("components/home/Welcome.tsx"), /\{first && page === 0 \? <NotMe \/> : null\}/);
    assert.match(read("components/home/SignOut.tsx"), /Not \{me\.firstName\}\?/);
    // Its edge is the card's, at every width the card changes at.
    assert.match(read("components/home/SignOut.tsx"), /className="k-card-last /);
    assert.equal(read("app/look.css").match(/\.k-card-last\b/g).length, 3);
  });
  test("the two rows of the account have room on a low window", () => {
    assert.match(read("components/home/Account.tsx"), /className="k-gate-list k-gate-few"/);
    const css = read("app/look.css");
    assert.match(css, /\.k-gate-list\.k-gate-few :is\(button, a\) \{\s*min-height: 76px;\s*padding-block: 8px;\s*\}/);
  });
});

describe("what a child chose, in words", () => {
  test("the days", () => {
    for (const [days, said] of [
      [[0, 1, 2, 3, 4, 5, 6], "Every day"], [[1, 2, 3, 4, 5], "Monday to Friday"], [[1, 2, 3, 4, 5, 6], "Monday to Saturday"], [[5, 1, 3], "Monday, Wednesday and Friday"],
      [[6, 0], "Saturday and Sunday"], [[5, 6, 0], "Friday to Sunday"], [[0], "Sunday"], [[0, 1], "Monday and Sunday"], [[0, 1, 2], "Monday, Tuesday and Sunday"],
    ]) assert.equal(daysInWords(days), said);
  });
  test("a subject, with and without a chapter and a test", () => {
    assert.equal(chapterOf(maths).number, 2);
    assert.equal(subjectLine(maths, "2027-01-03"), "Chapter 2, Parts of a Whole. School test in 12 days.");
    assert.equal(subjectLine({ ...maths, testOn: null }, "2027-01-03"), "Chapter 2, Parts of a Whole");
    assert.equal(subjectLine({ ...maths, chapterId: null, testOn: null }, "2027-01-03"), "No chapter chosen yet");
    assert.equal(testStrip("2027-01-08"), "Test family. Today is Friday, 8 Jan.");
  });
  test("only the choices are sent back, for every subject there is", () => {
    const c = { language: "english", days: [1], minutes: 15, subjects: [maths, { ...maths, courseId: 2, chapterId: null, testOn: null }] };
    assert.deepEqual(toSend(c), { language: "english", days: [1], minutes: 15, subjects: [{ courseId: 1, chapterId: 12, testOn: "2027-01-15" }, { courseId: 2, chapterId: null, testOn: null }] });
  });
});
