import { STEP_ACTION, STEP_LINE } from "./copy";
import { daysBetween, formatDayFull, formatDayLong, weekdayIndex, weekdayName, type Day } from "./dates";
import { STEP_NAME, emptyRecord, finishedToday, followUpOpensOn, nextFor, openCheck, partDoneToday, passedCheck, type Next } from "./path";
import type { Moment } from "./lines";
import type { Preferences, SkillRecord, StepKey } from "./types";
import type { SkillLite } from "./week";

/**
 * The one job on Today. It follows the same rules as the weekly plan, so the
 * two pages can never tell a child different things: a day off is a day off, a
 * test day has no new work, and a child who stopped has stopped.
 */
export type TodayJob = {
  kind: "check-open" | "test" | "rest" | "stopped" | "work" | "done" | "next-skill";
  /** The skill named above the heading. */
  skill: SkillLite;
  heading: string;
  detail: string;
  action: string;
  href: string;
  /** The line under the card. */
  note: string;
  /** A second way on, for a child who wants more. */
  more?: { label: string; href: string };
};

const ENOUGH = "Nothing more is needed today. Go on only if you feel like it.";
const LOOK = "Take a look when you’re ready.";
const ONE_JOB = "That is today’s one job. When it is done, you are done.";
/** Two steps share the day after these, and the plan says so too. */
const THEN: Partial<Record<StepKey, string>> = {
  start: "One short lesson comes after this. Then you are done for today.",
  practise: "One question from daily life comes after this, and one more only if something wobbled. Then you are done for today.",
};

export function todayJob(input: {
  today: Day;
  prefs: Preferences;
  records: Record<string, SkillRecord>;
  current: SkillLite;
  upNext: SkillLite;
  titles: Record<string, string>;
  stoppedOn: Day | null;
}): TodayJob {
  const { today, prefs, records, current, upNext, titles, stoppedOn } = input;
  const record = records[current.id] ?? emptyRecord();
  const next = nextFor(record, today);
  const step = `/step/${current.id}`;
  const nextSkill = { label: "See the Next Skill", href: `/skill/${upNext.id}` };

  const open = openCheck(records);
  if (open)
    return {
      kind: "check-open",
      skill: { id: open.skillId, title: titles[open.skillId] ?? current.title },
      heading: "Finish Your Check",
      detail: "Maths help stays closed until your last answer.",
      action: "Go to My Check",
      href: `/step/${open.skillId}`,
      note: "Your place is saved. Come back to it when you are ready.",
    };

  // What there is to do, before asking whether today is a day for it.
  const waitsFor = next.kind === "step" ? STEP_NAME[next.step] : next.kind === "recover" ? "Recovery Session" : null;
  const go = next.kind === "recover" ? `/recovery/${current.id}` : step;

  if (prefs.testOn === today)
    return {
      kind: "test",
      skill: current,
      heading: "School Test Today",
      detail: "No new work. Look at what you can already do, and go in calm.",
      action: "See What I Can Do",
      href: "/progress",
      note: "The plan picks up again after your test.",
    };

  if (waitsFor && stoppedOn === today)
    return {
      kind: "stopped",
      skill: current,
      heading: "Done for Today",
      detail: `You stopped at a good place. ${waitsFor} is waiting for you.`,
      action: "Carry On Anyway",
      href: go,
      note: ENOUGH,
    };

  if (waitsFor && partDoneToday(record, today))
    return {
      kind: "done",
      skill: current,
      heading: "Done for Today",
      detail: `You finished today’s part. ${waitsFor} comes next.`,
      action: "Carry On Anyway",
      href: go,
      note: ENOUGH,
    };

  // A second check comes on its own day, even a day off, as the plan says.
  const due = passedCheck(record) && next.kind === "step" && next.step === "followup" && followUpOpensOn(record)! <= today;
  if (waitsFor && !due && !prefs.days.includes(weekdayIndex(today)))
    return {
      kind: "rest",
      skill: current,
      heading: "Rest Day",
      detail: `You keep ${weekdayName(today)}s free. ${waitsFor} is next when you come back.`,
      action: "Do a Little Anyway",
      href: go,
      note: ENOUGH,
    };

  if (next.kind === "step")
    return { kind: "work", skill: current, heading: STEP_NAME[next.step], detail: STEP_LINE[next.step], action: STEP_ACTION[next.step], href: step, note: THEN[next.step] ?? ONE_JOB };
  if (next.kind === "recover")
    return { kind: "work", skill: current, heading: "Recovery Session", detail: "One idea, taken slowly, with me beside you.", action: "Start the Recovery Session", href: go, note: ONE_JOB };

  const done = finishedToday(record, today);
  if (!done && !prefs.days.includes(weekdayIndex(today)))
    return {
      kind: "rest",
      skill: upNext,
      heading: "Rest Day",
      detail: `You keep ${weekdayName(today)}s free. ${upNext.title} is next when you come back.`,
      action: nextSkill.label,
      href: nextSkill.href,
      note: ENOUGH,
    };
  if (next.kind === "wait")
    return done
      ? { kind: "done", skill: current, heading: "Done for Today", detail: `Your second check opens on ${formatDayLong(next.opensOn)}. Until then, the next skill is ready.`, action: nextSkill.label, href: nextSkill.href, note: ENOUGH }
      : { kind: "next-skill", skill: upNext, heading: "On to the Next Skill", detail: `Your second check in ${current.title} opens on ${formatDayLong(next.opensOn)}.`, action: nextSkill.label, href: nextSkill.href, note: LOOK };
  if (next.kind === "fresh-check")
    return done
      ? { kind: "done", skill: current, heading: "Done for Today", detail: `A fresh check opens when Krama has two ${current.title} questions you have never seen.`, action: nextSkill.label, href: nextSkill.href, note: ENOUGH }
      : { kind: "next-skill", skill: upNext, heading: "On to the Next Skill", detail: `A fresh check in ${current.title} opens when Krama has two questions you have never seen.`, action: nextSkill.label, href: nextSkill.href, note: LOOK };
  return done
    ? { kind: "done", skill: current, heading: "Mastered", detail: "Both checks right, a week apart, with all Maths help closed.", action: "Open the Proof Page", href: `/proof/${current.id}`, note: ENOUGH, more: nextSkill }
    : { kind: "next-skill", skill: upNext, heading: "On to the Next Skill", detail: `${current.title} is Mastered. This one builds on it.`, action: nextSkill.label, href: nextSkill.href, note: LOOK };
}

/** After this many days away the Buddy says hello again, and never asks why. */
export const AWAY = 3;

/** Which of the Buddy's moments Today is. On a day that asks for nothing,
 *  neither does the Buddy. */
export function todayMoment(job: TodayJob, next: Next, daysAway: number | null): Moment {
  if (job.kind === "check-open") return "today-open";
  if (job.kind === "test") return "today-test";
  if (job.kind === "rest") return "today-rest";
  if (job.kind === "stopped") return "today-stopped";
  if (job.kind === "next-skill") return "today-next";
  if (job.kind === "done" && next.kind === "step") return "today-part-done";
  if (next.kind === "mastered") return "today-mastered";
  if (next.kind === "wait") return "today-wait";
  if (next.kind === "fresh-check") return "today-fresh";
  if (next.kind === "step" && next.step === "followup") return "today-followup";
  const begun = next.kind !== "step" || next.step !== "start";
  if (begun && daysAway !== null && daysAway >= AWAY) return "today-back";
  return next.kind === "recover" ? "today-recover" : (`today-${next.step}` as Moment);
}

/** "School test today." The line on the plan card. */
export function testLine(testOn: Day | null, today: Day): string | null {
  if (!testOn || testOn < today) return null;
  const daysAway = daysBetween(today, testOn);
  if (daysAway === 0) return "School test today.";
  if (daysAway === 1) return "School test tomorrow.";
  return `School test in ${daysAway} days.`;
}

/** The chosen test day said back in words. A date box shows 5 January as 05/01
 *  on one device and 01/05 on another, so the figures alone can be misread. */
export function testInWords(testOn: Day | null, today: Day): string | null {
  if (!testOn) return null;
  const said = formatDayFull(testOn);
  const away = daysBetween(today, testOn);
  if (away < 0) return `${said} has already passed. Choose a day from today on.`;
  return `${said}. That is ${away === 0 ? "today" : away === 1 ? "tomorrow" : `${away} days from today`}.`;
}
