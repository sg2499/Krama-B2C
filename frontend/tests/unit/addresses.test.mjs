// Which address opens which pages. The rules are read here the way Next.js and
// Vercel read them. The built site is asked too, by hand, on every ship that
// changes them.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { CONTROL_HOST, FAMILIES_HOST, FAMILIES_PAGES, redirects, rewrites } from "../../addresses.mjs";

const { pathToRegexp } = createRequire(import.meta.url)("next/dist/compiled/path-to-regexp");
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CONTROL = "control.home.zetta-metrics.com";
const OUTLINE = ["krama-home.vercel.app", "krama-home-sg2499s-projects.vercel.app", "krama-home-git-main-sg2499s-projects.vercel.app", "localhost"];
const FAMILIES = "home.zetta-metrics.com";
const STRANGERS = ["example.com", "www.zetta-metrics.com", "krama.zetta-metrics.com", "evil-krama-home.vercel.app", "krama-home.vercel.app.example.com", "xcontrol.home.zetta-metrics.com", "controlxhome.zetta-metrics.com", "homexzetta-metrics.com", "xhome.zetta-metrics.com", `${FAMILIES}.example.com`, `${CONTROL}.example.com`];

const fits = (rule, host) => new RegExp(`^${rule.value}$`).test(host);
/** The address a page is served from, for this host and path. The rules are tried
 *  one after another, and each reads what the one before it wrote, as Next.js does. */
function opens(host, path) {
  const tried = (r) => {
    const keys = [];
    const found = pathToRegexp(r.source, keys, { strict: true, sensitive: false, delimiter: "/" }).exec(path);
    if (!found || !(r.has ?? []).every((h) => fits(h, host)) || (r.missing ?? []).some((h) => fits(h, host))) return null;
    return keys.reduce((to, k, i) => to.replace(`:${k.name}`, found[i + 1] ?? ""), r.destination);
  };
  for (const r of redirects) if (tried(r)) return tried(r);
  for (const r of rewrites.beforeFiles) path = tried(r) ?? path;
  return path;
}
const pages = readdirSync(join(ROOT, "app"), { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && e.name === "page.tsx")
  .map((e) => `/${relative(join(ROOT, "app"), e.parentPath).split(sep).filter((p) => p && !p.startsWith("(")).join("/")}`.replace(/\[(?:chapter|skill)\]/g, "12").replace(/\[\.{3}\w+\]|\[\w+\]/g, "anything"));
const isDesk = (p) => /^\/desk(\/|$)/.test(p);
const isHome = (p) => /^\/home(\/|$)/.test(p);
const isControl = (p) => /^\/control(\/|$)/.test(p);

describe("one website, three addresses", () => {
  test("it reads every page there is", () => {
    assert.equal(CONTROL_HOST, CONTROL);
    assert.ok(pages.length > 55 && pages.filter(isDesk).length > 6 && pages.filter(isControl).length > 14);
    assert.equal(FAMILIES_HOST, FAMILIES);
    assert.ok(!pages.some((p) => p === "/not-here" || p === "/desk/not-here" || p === "/home/not-here"), "these three must stay without a page");
  });
  test("Krama Control's own address opens its own pages and nothing else", () => {
    for (const p of pages) assert.equal(opens(CONTROL, p), p === "/" ? "/desk" : isDesk(p) ? p : "/desk/not-here", p);
    for (const p of ["/deskx", "/desks/people", "/today/desk", "/xdesk", "/robots.txt", "/icon.svgx", "/nothing"]) assert.equal(opens(CONTROL, p), "/desk/not-here", p);
    for (const p of ["/_next/static/chunks/a.js", "/icon.svg", "/favicon.ico", "/apple-icon.png"]) assert.equal(opens(CONTROL, p), p, p);
  });
  test("one chapter and one skill have a number, and anything else is a real \"not here\"", () => {
    for (const p of ["/desk/courses", "/desk/courses/7", "/desk/courses/7/225"]) assert.equal(opens(CONTROL, p), p);
    for (const p of ["/desk/courses/CH01", "/desk/courses/7/x", "/desk/courses/7/225/1", "/desk/courses/1.5", "/desk/courses/1234567890", "/desk/courses/7x"]) assert.equal(opens(CONTROL, p), "/desk/not-here", p);
  });
  test("no other address opens the real Krama Control", () => {
    for (const host of [...OUTLINE, FAMILIES, ...STRANGERS])
      for (const p of pages.filter(isDesk)) assert.equal(opens(host, p), host === FAMILIES ? "/home/not-here" : "/not-here", `${host}${p}`);
  });
  test("the outline's Krama Control, which has no lock, opens only on the test links", () => {
    for (const p of pages.filter(isControl)) {
      for (const host of OUTLINE) assert.equal(opens(host, p), p, `${host}${p}`);
      for (const host of STRANGERS) assert.equal(opens(host, p), "/not-here", `${host}${p}`);
      assert.equal(opens(FAMILIES, p), "/home/not-here", p);
    }
  });
  test("the outline's pages open on the outline's address", () => {
    for (const p of pages.filter((p) => !isDesk(p) && !isControl(p) && !isHome(p))) for (const host of OUTLINE) assert.equal(opens(host, p), p);
  });
  test("the families' address opens the pages with a server behind them, and nothing of the outline", () => {
    const real = pages.filter((p) => isHome(p) && p !== "/home/anything").map((p) => p.slice("/home".length)).sort();
    assert.deepEqual([...FAMILIES_PAGES].map((p) => `/${p}`).sort(), real);
    assert.equal(opens(FAMILIES, "/"), "/today");
    for (const p of pages.filter((p) => p !== "/")) assert.equal(opens(FAMILIES, p), real.includes(p) ? `/home${p}` : "/home/not-here", p);
    for (const p of ["/home", "/home/today", "/todayx", "/today/x", "/xtoday", "/nothing", "/robots.txt", "/icon.svgx"]) assert.equal(opens(FAMILIES, p), "/home/not-here", p);
    for (const p of ["/_next/static/chunks/a.js", "/icon.svg", "/favicon.ico", "/apple-icon.png"]) assert.equal(opens(FAMILIES, p), p, p);
  });
  test("and no other address opens them", () => {
    for (const host of [...OUTLINE, ...STRANGERS]) for (const p of pages.filter(isHome)) assert.equal(opens(host, p), "/not-here", `${host}${p}`);
    for (const p of pages.filter(isHome)) assert.equal(opens(CONTROL, p), "/desk/not-here", p);
  });
});
