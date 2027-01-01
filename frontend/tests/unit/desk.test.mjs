// Krama Control's own pages: what they do with the server's answers.
import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { NO_ANSWER, NOT_KNOWN, ask, isSignedOut, refusalIn } from "../../.test-build/lib/desk/ask.mjs";
import { ROLE_LINES, ROLE_NAMES, firstPage, inFours, isOwner, lastsFor, rolesSaid, secondsLeft } from "../../.test-build/lib/desk/staff.mjs";
import { formatMoment } from "../../.test-build/lib/dates.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const server = (f) => readFileSync(join(ROOT, "..", "backend", "app", f), "utf8");
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const answers = (make) => {
  const calls = [];
  globalThis.fetch = async (...call) => { calls.push(call); return make(); };
  return calls;
};
const reply = (status, body) => () => new Response(body === undefined ? null : typeof body === "string" ? body : JSON.stringify(body), { status });

describe("asking the server", () => {
  test("with our header and the cookie, and nothing said about the page", async () => {
    const calls = answers(reply(200, { a: 1 }));
    assert.deepEqual(await ask("POST", "/api/staff/sign-in", { signInName: "nila" }), { ok: true, data: { a: 1 } });
    const [, how] = calls[0];
    assert.equal(how.headers["X-Krama-Home"], "1");
    assert.deepEqual([how.credentials, how.referrerPolicy, how.cache], ["include", "no-referrer", "no-store"]);
    assert.equal(how.body, '{"signInName":"nila"}');
    await ask("GET", "/api/staff/me");
    assert.equal(calls[1][1].body, undefined);
    assert.equal(calls[1][1].headers["Content-Type"], undefined);
  });
  test("a file goes as it is, under its own type", async () => {
    const calls = answers(reply(200, {}));
    const file = new Blob(["packed"], { type: "application/gzip" });
    await ask("POST", "/x", file, "file");
    assert.equal(calls[0][1].body, file);
    assert.equal(calls[0][1].headers["Content-Type"], "application/gzip");
  });
  test("an answer with nothing in it is an answer", async () => {
    answers(reply(204));
    assert.equal((await ask("POST", "/x")).ok, true);
  });
  test("the server's own sentence reaches the person, with the reference", async () => {
    answers(reply(400, { error: { code: "CODE_WRONG", message: "That code doesn’t match.", reference: "KH-ABCD-EFGH", retryAfterSeconds: 3 } }));
    assert.deepEqual((await ask("POST", "/x")).refusal, { code: "CODE_WRONG", message: "That code doesn’t match.", reference: "KH-ABCD-EFGH" });
  });
  test("anything else that comes back is never shown (U1)", async () => {
    for (const odd of ["<html>502 Bad Gateway</html>", "", { detail: "Not Found" }, { error: "text" }, { error: { code: 5, message: "x" } }, { error: { code: "X" } }, { error: { code: "X", message: { a: 1 } } }, "null"]) {
      answers(reply(502, odd));
      assert.deepEqual((await ask("GET", "/x")).refusal, NO_ANSWER);
      assert.deepEqual((await ask("POST", "/x")).refusal, NOT_KNOWN);
    }
    answers(reply(200, "<html>a sign-in page of somebody's wifi</html>"));
    assert.equal((await ask("GET", "/x")).ok, false);
    assert.deepEqual(refusalIn(null, NO_ANSWER), NO_ANSWER);
  });
  test("no answer to a change is not called a failure: it may have been done", async () => {
    globalThis.fetch = async () => { throw new TypeError("Failed to fetch"); };
    assert.match((await ask("POST", "/x")).refusal.message, /may or may not have been done/);
    assert.doesNotMatch((await ask("GET", "/x")).refusal.message, /done|fetch/);
  });
});

describe("the page and the server say the same", () => {
  test("the page is covered on exactly the refusals the server gives a 401", () => {
    const gives = [...server("errors.py").matchAll(/"([A-Z_]+)": Words\(\s*(\d+)/g)];
    assert.ok(gives.length > 25);
    // These three are only ever said to a child (backend/app/children.py).
    const childs = ["NOT_USED", "LONG_AGO", "PASSWORD_CHANGED"];
    for (const code of childs) assert.ok(gives.some(([, c, status]) => c === code && status === "401"), code);
    for (const [, code, status] of gives) assert.equal(isSignedOut({ code, message: "" }), status === "401" && !childs.includes(code), code);
  });
  test("the three roles", () => {
    const roles = [.../^class Role\(StrEnum\):\n([^]*?)\n\n/m.exec(server("staff.py"))[1].matchAll(/= "([^"]+)"/g)].map(([, r]) => r);
    assert.deepEqual(roles, Object.keys(ROLE_NAMES));
    assert.deepEqual(roles, Object.keys(ROLE_LINES));
  });
});

describe("small things the pages work out", () => {
  const me = (more) => ({ name: "Nila", signInName: "nila", roles: ["message reader"], backUpCodesLeft: 10, idleInSeconds: 1800, idleAfterSeconds: 1800, endsInSeconds: 43200, ...more });
  test("where each person starts: never a page that isn't theirs", () => {
    assert.equal(firstPage(me()), "/desk/your-sign-in");
    assert.equal(firstPage(me({ roles: ["academic reviewer", "owner"] })), "/desk/people");
    assert.equal(firstPage(me({ roles: ["message reader", "academic reviewer"] })), "/desk/courses");
    assert.ok(!isOwner(me()));
    assert.equal(rolesSaid(["owner", "message reader"]), "Owner, Message Reader");
  });
  test("the page is covered at whichever end comes first", () => {
    assert.equal(secondsLeft(me()), 1800);
    assert.equal(secondsLeft(me({ endsInSeconds: 60 })), 60);
    assert.equal(secondsLeft(me({ idleInSeconds: -5 })), 0);
  });
  test("how long a sign-in lasts is said as the server has it", () => {
    assert.equal(lastsFor({ idleAfterSeconds: 1800 }), "A sign-in ends by itself after 30 minutes without use, and after 12 hours at most.");
    assert.match(lastsFor({ idleAfterSeconds: 2700 }), /after 45 minutes without use/);
    assert.equal(lastsFor({ idleAfterSeconds: 43200 }), "A sign-in ends by itself after 12 hours.");
    // After each answer the page is covered that much later, and no other length.
    const page = readFileSync("components/desk/Desk.tsx", "utf8");
    assert.match(page, /idle\.current = who\.idleAfterSeconds;/);
    assert.match(page, /coverIn\(Math\.max\(0, Math\.min\(idle\.current, /);
    for (const file of ["components/desk/Desk.tsx", "components/desk/YourSignIn.tsx"]) assert.doesNotMatch(readFileSync(file, "utf8"), /30 minutes|30 \* 60/, file);
  });
  test("a key is read out in fours", () => assert.equal(inFours("ABCDEFGHIJ"), "ABCD EFGH IJ"));
  test("a moment is said in India's day and time, on every device (U5)", () => {
    assert.equal(formatMoment("2026-12-25T09:35:59.120000Z"), "25 Dec 2026, 3:05 pm");
    assert.equal(formatMoment("2026-12-31T18:30:00+00:00"), "1 Jan 2027, 12:00 am");
    assert.equal(formatMoment("2026-12-25T06:31:00Z"), "25 Dec 2026, 12:01 pm");
  });
});
