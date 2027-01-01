// A page that broke may tell Krama's server which page, which build and which
// kind of fault, and nothing else (R8, D1). And the checks that guard the server
// are really on GitHub.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { PAGES, REPORTS_FROM, patternOf, reportOf, tellKrama } from "../../.test-build/lib/faults.mjs";
import { CONTROL_PAGES } from "../../.test-build/lib/control/pages.mjs";
import { HOME_PAGES } from "../../.test-build/lib/home/pages.mjs";
import { DESK_PAGES } from "../../.test-build/lib/desk/pages.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (...at) => readFileSync(join(ROOT, ...at), "utf8");
const ALL = [...PAGES, ...CONTROL_PAGES, ...DESK_PAGES];
const BUILD = "7f1f439";
const broken = (more = {}) => ({ name: "TypeError", message: "Anaya wrote 42", stack: "TypeError: Anaya wrote 42\n    at x (https://home.example/_next/static/chunks/app/(app)/(child)/today/page-0a1b2c3d4e5f6071.js:1:2045)", ...more });

describe("what a report holds", () => {
  test("the page's pattern, the kind, the build and the place, and nothing more", () => {
    assert.deepEqual(reportOf(broken(), "/skill/anaya-singh", PAGES, BUILD), { page: "/skill/[skillId]", kind: "TypeError", build: BUILD, place: "0a1b2c3d4e5f6071:1:2045" });
  });
  test("never a word of the error's own message, or of the address", () => {
    for (const error of [broken(), broken({ name: "Anaya" }), broken({ stack: "Anaya wrote 42" }), broken({ digest: "Anaya" }), {}])
      for (const path of ["/skill/anaya", "/anaya", "/today/anaya/42", "/proof/anaya/", ""]) assert.doesNotMatch(JSON.stringify(reportOf(error, path, PAGES, "anaya42")), /anaya|42/i);
  });
  test("a fault on the server's side is named as one", () => assert.equal(reportOf(broken({ digest: "123" }), "/today", PAGES, BUILD).kind, "ServerError"));
  test("a page with its own name comes before one that fits any name", () => {
    assert.equal(patternOf("/join/ready", ["/join/[any]", "/join/ready"]), "/join/ready");
    for (const page of ALL) assert.equal(patternOf(page.replace(/\[\w+\]/g, "x1"), ALL), page);
    assert.equal(patternOf("/today/", PAGES), "/today");
    assert.equal(patternOf("/", PAGES), "/");
    assert.equal(patternOf("/skill/", PAGES), "other");
  });
  test("Talk to Someone is never told, however it is written", () => {
    for (const path of ["/talk-to-someone", "/talk-to-someone/", "/Talk-To-Someone"]) assert.equal(reportOf(broken(), path, PAGES, BUILD), null);
  });
});

describe("who may send one", () => {
  const sent = (origin, pathname, from) => {
    const calls = [];
    const before = { window: globalThis.window, fetch: globalThis.fetch };
    globalThis.window = { location: { origin, pathname } };
    globalThis.fetch = (...call) => { calls.push(call); return Promise.reject(new Error("offline")); };
    try {
      if (from) tellKrama(broken(), PAGES, from);
      else tellKrama(broken(), PAGES);
    } finally {
      Object.assign(globalThis, before);
    }
    return calls;
  };
  const HOME = "https://home.example";
  test("Krama Control's address and the families' own, and never the outline: it promises that nothing leaves the browser", () => {
    assert.deepEqual([...REPORTS_FROM], ["https://control.home.zetta-metrics.com", "https://home.zetta-metrics.com"]);
    assert.equal(sent("https://home.zetta-metrics.com", "/today").length, 1);
    assert.equal(sent("https://control.home.zetta-metrics.com", "/desk/people").length, 1);
    for (const origin of ["https://krama-home.vercel.app", "http://localhost:3000", "null"]) assert.equal(sent(origin, "/today").length, 0);
  });
  test("only an address on the list, whole", () => {
    assert.equal(sent(HOME, "/today", [HOME]).length, 1);
    for (const other of [`${HOME}.evil.example`, "http://home.example", "https://krama-home.vercel.app"]) assert.equal(sent(other, "/today", [HOME]).length, 0);
    assert.equal(sent(HOME, "/talk-to-someone", [HOME]).length, 0);
  });
  test("with our header, no cookie, and quietly when it fails", () => {
    const [[, how]] = sent(HOME, "/today", [HOME]);
    assert.equal(how.headers["X-Krama-Home"], "1");
    assert.equal(how.credentials, "omit");
    assert.deepEqual(Object.keys(JSON.parse(how.body)).sort(), ["build", "kind", "page", "place"]);
  });
  test("every error page tells, and no other file calls the server", () => {
    const files = ["app", "components", "lib"].flatMap((dir) => readdirSync(join(ROOT, dir), { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && /\.tsx?$/.test(e.name)).map((e) => relative(ROOT, join(e.parentPath, e.name)).split(sep).join("/")));
    for (const f of files.filter((f) => /(^|\/)error\.tsx$/.test(f))) assert.match(read(f), /tellKrama\(error, (?:CONTROL_|DESK_|HOME_)?PAGES\)/, f);
    assert.deepEqual(files.filter((f) => /fetch\(|sendBeacon|XMLHttpRequest|WebSocket|EventSource|NEXT_PUBLIC_API/.test(read(f))).sort(), ["lib/ask.ts", "lib/faults.ts"]);
  });
  test("the browser may call our own address and our server's, and no other", async () => {
    const at = join(ROOT, "next.config.mjs");
    const was = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    const { default: config } = await import(`file://${at.split(sep).join("/").replace(/^(?=[A-Za-z]:)/, "/")}?live`);
    process.env.NODE_ENV = was;
    const rules = (await config.headers())[0].headers.find((h) => h.key === "Content-Security-Policy").value.split("; ");
    assert.ok(rules.includes("connect-src 'self' https://api.home.zetta-metrics.com"), rules.join("\n"));
    assert.equal(config.env.NEXT_PUBLIC_API, "https://api.home.zetta-metrics.com");
    assert.deepEqual(rules.filter((r) => /https?:/.test(r)).length, 1);
  });
});

describe("the two lists of pages, and the checks on GitHub", () => {
  const pagesUnder = (dir) => readdirSync(join(ROOT, dir), { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && e.name === "page.tsx")
    .map((e) => `/${relative(join(ROOT, "app"), e.parentPath).split(sep).filter((p) => p && !p.startsWith("(")).join("/")}`);
  test("every page is on the website's list, but the one that is never told", () => {
    // A family's real page is told by the address it is opened at (addresses.mjs),
    // and each of them has a page of the outline with the same address.
    const all = pagesUnder("app").filter((p) => !p.endsWith("/talk-to-someone") && !p.includes("[..."));
    const real = all.filter((p) => !p.startsWith("/home/"));
    const home = all.filter((p) => p.startsWith("/home/")).map((p) => p.slice("/home".length)).sort();
    assert.deepEqual([...HOME_PAGES].sort(), home);
    for (const p of home) assert.ok(PAGES.includes(p), p);
    assert.ok(real.length > 45);
    assert.deepEqual([...ALL].sort(), real.sort());
    assert.ok(CONTROL_PAGES.every((p) => p.startsWith("/control")) && DESK_PAGES.every((p) => p.startsWith("/desk")) && PAGES.every((p) => !/^\/(?:control|desk)/.test(p)));
  });
  test("the server keeps the same lists", () => {
    const server = read("..", "backend", "app", "faults.py");
    const list = (name) => [...new RegExp(`^${name} = frozenset\\(\\s*\\[([^]*?)\\]\\s*\\)`, "m").exec(server)[1].matchAll(/"([^"]+)"/g)].map(([, x]) => x).sort();
    assert.deepEqual(list("PAGES"), [...PAGES].sort());
    assert.deepEqual(list("CONTROL_PAGES"), [...CONTROL_PAGES, ...DESK_PAGES].sort());
    for (const kind of list("KINDS").filter((k) => k !== "ServerError")) assert.equal(reportOf({ name: kind }, "/", PAGES, "").kind, kind);
  });
  test("GitHub really runs the server's checks, so a ship without them stops", () => {
    assert.ok(existsSync(join(ROOT, "..", "backend", "requirements.txt")));
    const steps = read("..", ".github", "workflows", "ci.yml");
    for (const needed of [/^\s+image: postgres:17$/m, /^\s+run: ruff check \.$/m, /^\s+run: python -m pytest tests -q$/m, /^\s+run: pip-audit -r requirements\.txt$/m, /^\s+TEST_DATABASE_URL: \S+_test$/m, /^\s+run: python scripts\/copy_marker\.py compare$/m, /^\s+run: npm test$/m])
      assert.match(steps, needed, "paste the new ci.yml in first: see the ship's steps");
    assert.doesNotMatch(steps, /continue-on-error|\|\| true/);
  });
});
