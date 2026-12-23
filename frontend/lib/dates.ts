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

/** The Sunday a Sunday Page belongs to: today if it is Sunday, or the last one. */
export function latestSunday(today: Day): Day {
  return addDays(today, -weekdayIndex(today));
}
