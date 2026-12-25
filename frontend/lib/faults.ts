/**
 * A page that broke can tell Krama Home's own server which page, which build and
 * which kind of fault. Never who, and nothing that was typed: the error's own
 * message is not sent, because it can hold a child's words.
 *
 * The server keeps the same two lists (backend/app/faults.py), and writes
 * "other" for anything that isn't on them.
 */

/**
 * The addresses whose pages may send a report. Only Krama Control's own: the
 * people there are Krama's. Every family's page is still an outline that promises
 * that nothing leaves the browser. Their address is added with the first page of
 * theirs that has a server behind it, and the same day the words for parents are
 * read again.
 */
export const REPORTS_FROM: readonly string[] = ["https://control.home.zetta-metrics.com"];

export const PAGES: readonly string[] = [
  "/", "/account", "/buddy", "/learn", "/learn/[chapterId]", "/lesson/[skillId]", "/plan", "/progress",
  "/proof/[skillId]", "/recovery/[skillId]", "/skill/[skillId]", "/sunday", "/today", "/step/[skillId]",
  "/welcome", "/forgotten-password", "/forgotten-password/code", "/forgotten-password/done",
  "/forgotten-password/new", "/help", "/how-it-works", "/join", "/join/confirm", "/join/ready", "/join/sign-in",
  "/join/your-child", "/join/your-say", "/money-promise", "/privacy", "/refunds", "/safety", "/sign-in", "/terms",
  "/try", "/what-you-get",
];

const KINDS = ["ChunkLoadError", "Error", "RangeError", "ReferenceError", "SecurityError", "SyntaxError", "TypeError"];

export type Report = { page: string; kind: string; build: string; place: string };
type Broken = { name?: string; stack?: string; digest?: string };

/** The page's pattern, "/skill/[skillId]", never the address with a name in it. */
export function patternOf(path: string, pages: readonly string[]): string {
  const parts = path.replace(/\/+$/, "").split("/");
  const fits = (page: string) => {
    const own = page.replace(/\/+$/, "").split("/");
    return own.length === parts.length && own.every((p, i) => (p.startsWith("[") ? parts[i] !== "" : p === parts[i]));
  };
  // A page with its own name comes before one that fits any name.
  return pages.find((p) => !p.includes("[") && fits(p)) ?? pages.find(fits) ?? "other";
}

/** Null when nothing may be told. Talk to Someone promises that Krama is not
 *  told it was opened, and a report from there would tell. */
export function reportOf(error: Broken, path: string, pages: readonly string[], build: string): Report | null {
  if (path.toLowerCase().includes("talk-to-someone")) return null;
  // The fingerprint in the script's file name, with the line and column.
  const at = /-([0-9a-f]{16})\.js:(\d+):(\d+)/.exec(error.stack ?? "");
  return {
    page: patternOf(path, pages),
    kind: error.digest ? "ServerError" : KINDS.includes(error.name ?? "") ? error.name! : "other",
    build: /^[0-9a-f]{7}$/.test(build) ? build : "other",
    place: at ? `${at[1]}:${at[2]}:${at[3]}` : "other",
  };
}

/** Sends one report and never says so, works or not: the page has already told
 *  the person what to do. */
export function tellKrama(error: Broken, pages: readonly string[], from: readonly string[] = REPORTS_FROM): void {
  const { origin, pathname } = window.location;
  if (!from.includes(origin)) return;
  const report = reportOf(error, pathname, pages, process.env.NEXT_PUBLIC_BUILD ?? "");
  if (!report) return;
  void fetch(`${process.env.NEXT_PUBLIC_API}/api/faults`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Krama-Home": "1" },
    body: JSON.stringify(report),
    // No cookie: the server is not to know whose page it was.
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
  }).catch(() => undefined);
}
