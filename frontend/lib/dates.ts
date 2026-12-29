/** Dates are plain "YYYY-MM-DD" days. A child's follow-up falls on a day, not
 *  at an hour, so no time zone can move it. */
export type Day = string;

const DAY_MS = 86_400_000;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const MONTHS_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

function toMs(day: Day): number {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y!, m! - 1, d!);
}

export function addDays(day: Day, count: number): Day {
  return new Date(toMs(day) + count * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from `a` to `b`; negative when `b` is earlier. */
export function daysBetween(a: Day, b: Day): number {
  return Math.round((toMs(b) - toMs(a)) / DAY_MS);
}

/** 0 for Sunday, 6 for Saturday. */
export function weekdayIndex(day: Day): number {
  return new Date(toMs(day)).getUTCDay();
}

export function weekdayName(day: Day): string {
  return WEEKDAYS[weekdayIndex(day)]!;
}

/** "23 Dec 2026" */
export function formatDay(day: Day): string {
  const [y, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS[m! - 1]} ${y}`;
}

/** "Wednesday, 23 Dec" */
export function formatDayLong(day: Day): string {
  const [, m, d] = day.split("-").map(Number);
  return `${weekdayName(day)}, ${d} ${MONTHS[m! - 1]}`;
}

/** "Wednesday, 23 December 2026": for a day that must not be misread. */
export function formatDayFull(day: Day): string {
  const [y, m, d] = day.split("-").map(Number);
  return `${weekdayName(day)}, ${d} ${MONTHS_FULL[m! - 1]} ${y}`;
}

/** "14 to 20 Dec 2026", and as much more as a month or a year between them needs. */
export function formatDays(from: Day, to: Day): string {
  const [y, m, d] = from.split("-").map(Number);
  const start = !to.startsWith(String(y)) ? formatDay(from) : from.slice(0, 7) === to.slice(0, 7) ? String(d) : `${d} ${MONTHS[m! - 1]}`;
  return `${start} to ${formatDay(to)}`;
}

/** The Sunday a Sunday Page belongs to: today if it is Sunday, or the last one. */
export function latestSunday(today: Day): Day {
  return addDays(today, -weekdayIndex(today));
}

/** "25 Dec 2026, 3:05 pm", in India, on every device (U5). For a moment the
 *  server wrote down. */
export function formatMoment(iso: string): string {
  const [day, time] = new Date(Date.parse(iso) + 330 * 60_000).toISOString().split("T") as [string, string];
  const [hour, minute] = time.split(":").map(Number) as [number, number];
  return `${formatDay(day)}, ${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "am" : "pm"}`;
}
