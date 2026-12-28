import { weekdayName, type Day } from "./dates";
import type { TodayJob } from "./today";
import type { PlanItem } from "./week";

/** How Today looks for each kind of day. What the day holds is decided in
 *  lib/today.ts and lib/week.ts, and nothing here changes it. */

/** The heading in two parts: the last word is the gold one. */
export function headingParts(job: Pick<TodayJob, "kind" | "heading">): [plain: string, gold: string] {
  if (job.kind === "work") return [job.heading, "Today"];
  const cut = job.heading.lastIndexOf(" ");
  return [job.heading.slice(0, Math.max(0, cut)), job.heading.slice(cut + 1)];
}

/** What the step with the light on it is called. On a day that asks for
 *  nothing it is only what comes next. */
export const whereNow = (job: Pick<TodayJob, "kind">): "Today" | "Next" => (job.kind === "work" || job.kind === "check-open" ? "Today" : "Next");

export type WeekRow = { day: string; what: string; now: boolean };

/** The first days of the plan, for the card. The card already names the skill
 *  in hand, so its own days leave that name out. Work on a skill still to come
 *  is only that skill's name: the Plan page says the rest. */
export function weekRows(items: readonly PlanItem[], currentTitle: string, today: Day, count = 4): WeekRow[] {
  const own = `${currentTitle}: `;
  return items.slice(0, count).map(({ day, title, kind }) => ({
    day: day === today ? "Today" : weekdayName(day),
    what: title.startsWith(own) ? title.slice(own.length) : kind === "work" ? title.split(": ")[0]! : title,
    now: day === today,
  }));
}
