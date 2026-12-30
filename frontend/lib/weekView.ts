import { formatDayLong, type Day } from "./dates";
import type { Next } from "./path";
import { CHECK_AGAIN, type CheckDay, type PlanItem, type SundayPage } from "./week";

/**
 * How the Plan and the Sunday Page put the week in blocks and in words. What
 * the week holds is decided in lib/week.ts, and nothing here changes it. The
 * Sunday Page on the screen, on paper and in a message all use these sentences.
 */

/** One day of the plan, and its place in the block it belongs to. */
export type PlanDay = PlanItem & {
  /** The day that begins the block: it holds the name and stands for them all. */
  first: boolean;
  last: boolean;
  /** How many days the block has. */
  span: number;
  /** A name too long for the usual letters in a block this wide. */
  long: boolean;
};

/** Days of work on one skill, one after the other, stand as one block. A check,
 *  a test and a day off each stand alone. */
export function planDays(items: readonly PlanItem[]): PlanDay[] {
  const joined = (a?: PlanItem, b?: PlanItem) => a?.kind === "work" && b?.kind === "work" && a.skillId === b.skillId;
  return items.map((item, i) => {
    let from = i;
    let to = i;
    while (joined(items[from - 1], items[from])) from--;
    while (joined(items[to], items[to + 1])) to++;
    const span = to - from + 1;
    return { ...item, first: from === i, last: to === i, span, long: isLong(item.name ?? "", span) };
  });
}

/** By its letters, or by one word that would not fit across a single day. Tried
 *  on every skill name of the first real course, at every width. */
function isLong(name: string, span: number): boolean {
  return span < 3 && (name.length > 15 * span + 4 || (span === 1 && name.split(/[\s–-]+/).some((word) => word.length > 10)));
}

const some = (n: number) => (n === 1 ? "One" : String(n));
const skills = (n: number) => (n === 1 ? "skill" : "skills");

/** The week in one line. Only a skill proved twice is one a child "can do". */
export function weekHeadline({ proved, notYet, daysPractised }: Pick<SundayPage, "proved" | "notYet" | "daysPractised">, name: string): string {
  const twice = proved.filter((p) => p.again).length;
  const once = proved.length - twice;
  const gaps = notYet.length;
  const back = `, and ${some(gaps).toLowerCase()} to go back to`;
  if (twice) return `${some(twice)} more ${skills(twice)} ${name} can do alone${gaps ? back : ""}`;
  if (once) return `${some(once)} ${skills(once)} done alone${gaps ? back : " for the first time"}`;
  if (gaps) return `${some(gaps)} ${skills(gaps)} to go back to`;
  return daysPractised ? "Practice came first this week" : "A quiet week";
}

export function provedLine({ again, on, apart }: SundayPage["proved"][number]): string {
  return again ? `Done alone twice, ${apart} ${apart === 1 ? "day" : "days"} apart.` : `Done alone on ${formatDayLong(on)}. We check again a week later before it counts.`;
}

/** What is true now about a skill whose check was not passed. */
export function notYetLine(next: Next): string {
  return `Not there yet. ${next.kind === "fresh-check" ? "The Recovery Session is done. A fresh check comes next." : "A Recovery Session comes next, then a fresh check."}`;
}

export type ComesNext = { name: string; part: string };

/** The next piece of work, from the plan itself, and every second check still to
 *  come: one can be planned for after the plan's last day. A check that has
 *  opened is said to be open; the others are named by the day they are planned
 *  for, as on the Plan. */
export function comesNext(plan: readonly PlanItem[], checks: readonly CheckDay[], titles: Record<string, string>, today: Day): ComesNext[] {
  const said = (open: boolean) =>
    checks.filter((c) => c.opens <= today === open).map((c) => ({ name: titles[c.skillId] ?? "This Skill", part: open ? `${CHECK_AGAIN} is open now` : `${CHECK_AGAIN} on ${formatDayLong(c.day)}` }));
  const work = plan.find((day) => day.kind === "work");
  return [...said(true), ...(work ? [{ name: work.name!, part: work.part }] : []), ...said(false)];
}

/** The same page as a message. */
export function shareText({ page, name, week, titles, nextOf }: { page: SundayPage; name: string; week: string; titles: Record<string, string>; nextOf: (skillId: string) => Next }): string {
  const days = page.daysPractised;
  return [
    `${name}’s week at Krama Home, ${week}`,
    ...page.proved.map((p) => `${titles[p.skillId]}: ${provedLine(p)}`),
    ...page.notYet.map((id) => `${titles[id]}: ${notYetLine(nextOf(id))}`),
    ...(page.proved.length + page.notYet.length ? [] : [days ? `${days} ${days === 1 ? "day" : "days"} of practice.` : "No practice this week."]),
    "From Krama Home",
  ].join("\n");
}
