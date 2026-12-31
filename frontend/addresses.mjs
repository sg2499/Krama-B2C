/**
 * Which address opens which pages. One website, three addresses:
 *
 *   control.home.zetta-metrics.com   Krama's own side: /desk, and nothing else
 *   krama-home.vercel.app            the outline, its Krama Control included
 *   home.zetta-metrics.com           the families' site (from ship 6 of H2 and H3)
 *
 * What may open is listed, never what may not (T11): an address nobody thought of
 * gets no page of Krama's side. This only keeps the pages apart. What is on them
 * is guarded by the server.
 */

/** Where Krama Control's real pages are. On this computer:
 *  KRAMA_CONTROL_HOST=localhost makes a dev server that is Control. */
export const CONTROL_HOST = process.env.KRAMA_CONTROL_HOST ?? "control.home.zetta-metrics.com";
/** The only places where the outline's Krama Control still opens. It has no lock. */
const OUTLINE = "(?:krama-home[a-z0-9-]*\\.vercel\\.app|localhost)";

const exactly = (host) => host.replaceAll(".", "\\.");
const control = { type: "host", value: exactly(CONTROL_HOST) };
const outline = { type: "host", value: OUTLINE };
// Two addresses that have no page, so each side answers with its own "not here".
const NOT_IN_CONTROL = "/desk/not-here";
const NOT_IN_KRAMA_HOME = "/not-here";

export const redirects = [{ source: "/", has: [control], destination: "/desk", permanent: false }];

export const rewrites = {
  beforeFiles: [
    { source: "/:path((?!desk(?:/|$)|_next/|favicon\\.ico$|icon\\.svg$|apple-icon\\.png$).+)", has: [control], destination: NOT_IN_CONTROL },
    // One chapter and one skill have a number. Anything else is a real "not here".
    { source: "/desk/courses/:odd((?!\\d{1,9}(?:/\\d{1,9})?$).+)", has: [control], destination: NOT_IN_CONTROL },
    { source: "/desk/:path*", missing: [control], destination: NOT_IN_KRAMA_HOME },
    { source: "/control/:path*", missing: [outline], destination: NOT_IN_KRAMA_HOME },
  ],
  afterFiles: [],
  fallback: [],
};
