// Which address opens which pages. The rules are read here the way Next.js and
// Vercel read them. The built site is asked too, by hand, on every ship that
// changes them.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { CONTROL_HOST, redirects, rewrites } from "../../addresses.mjs";

const { pathToRegexp } = createRequire(import.meta.url)("next/dist/compiled/path-to-regexp");
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CONTROL = "control.home.zetta-metrics.com";
const OUTLINE = ["krama-home.vercel.app", "krama-home-sg2499s-projects.vercel.app", "krama-home-git-main-sg2499s-projects.vercel.app", "localhost"];
const FAMILIES = "home.zetta-metrics.com";
const STRANGERS = ["example.com", "www.zetta-metrics.com", "krama.zetta-metrics.com", "evil-krama-home.vercel.app", "krama-home.vercel.app.example.com", "xcontrol.home.zetta-metrics.com", "controlxhome.zetta-metrics.com", `${CONTROL}.example.com`];

const fits = (rule, host) => new RegExp(`^${rule.value}$`).test(host);
/** The address a page is served from, for this host and path. */
function opens(host, path) {
  for (const r of [...redirects, ...rewrites.beforeFiles])
    if (pathToRegexp(r.source, [], { strict: true, sensitive: false, delimiter: "/" }).test(path) && (r.has ?? []).every((h) => fits(h, host)) && !(r.missing ?? []).some((h) => fits(h, host))) return r.destination;
  return path;
}
const pages = readdirSync(join(ROOT, "app"), { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && e.name === "page.tsx")
  .map((e) => `/${relative(join(ROOT, "app"), e.parentPath).split(sep).filter((p) => p && !p.startsWith("(")).join("/")}`.replace(/\[(?:chapter|skill)\]/g, "12").replace(/\[\.{3}\w+\]|\[\w+\]/g, "anything"));
const isDesk = (p) => /^\/desk(\/|$)/.test(p);
const isControl = (p) => /^\/control(\/|$)/.test(p);

describe("one website, three addresses", () => {
  test("it reads every page there is", () => {
    assert.equal(CONTROL_HOST, CONTROL);
    assert.ok(pages.length > 55 && pages.filter(isDesk).length > 6 && pages.filter(isControl).length > 14);
    assert.ok(!pages.some((p) => p === "/not-here" || p === "/desk/not-here"), "these two must stay without a page");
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
      for (const p of pages.filter(isDesk)) assert.equal(opens(host, p), "/not-here", `${host}${p}`);
  });
  test("the outline's Krama Control, which has no lock, opens only on the test links", () => {
    for (const p of pages.filter(isControl)) {
      for (const host of OUTLINE) assert.equal(opens(host, p), p, `${host}${p}`);
      for (const host of [FAMILIES, ...STRANGERS]) assert.equal(opens(host, p), "/not-here", `${host}${p}`);
    }
  });
  test("a family's pages open everywhere but on Krama's side", () => {
    for (const p of pages.filter((p) => !isDesk(p) && !isControl(p))) for (const host of [...OUTLINE, FAMILIES]) assert.equal(opens(host, p), p);
  });
});
