import { addDays, daysBetween, latestSunday, weekdayIndex } from "./dates";
import type { Day } from "./dates";
import { SITTINGS, STEP_NAME, countAlone, countRight, emptyRecord, finishedToday, followUpOpensOn, nextFor, passedCheck, passedFollowUp } from "./path";
import type { Answer, Preferences, SkillRecord, StepKey } from "./types";

/** The weekly plan and the Sunday Page. Both are worked out by rule from the
 *  child's own record; the Buddy only explains them. */

export type SkillLite = { id: string; title: string };

export type PlanItem = {
  day: Day;
  skillId: string | null;
  /** The name and the part in one line. */
  title: string;
  /** The skill's own name, or what the day is. Null on a day with nothing. */
  name: string | null;
  /** What is done that day. */
  part: string;
  why: string;
  kind: "work" | "check" | "test" | "rest";
};

export const CHECK_AGAIN = "Check Again";

/** What the plan calls each sitting (SITTINGS, lib/path.ts). A child who is
 *  part of the way in joins at the sitting that holds the next step. */
const SITTING_WORDS = [
  { title: "Starting Check and Lesson", why: "See what is known, then one short lesson." },
  { title: "Practise and Apply", why: "Three questions, then one from daily life." },
  { title: "Check Alone", why: "Two questions, with no help on them." },
];

/** Every step of this sitting that is still to do. */
function restOfSitting(step: StepKey, sitting: number): string {
  return SITTINGS[sitting]![0] === step ? SITTING_WORDS[sitting]!.title : STEP_NAME[step];
}

/** What the plan calls the work that begins at this step. Any page that names
 *  what comes next uses this, so it can never differ from the plan. */
export function sittingTitle(step: StepKey): string {
  return restOfSitting(step, SITTINGS.findIndex((steps) => steps.includes(step)));
}

export type CheckDay = {
  skillId: string;
  /** The day it opens, from the record. */
  opens: Day;
  /** The day it is planned for: the first one from then that is free. */
  day: Day;
};

/** Every second check still to be done, each on a day of its own. A school test
 *  takes its whole day, a child who stopped has stopped, and nothing is asked
 *  twice in a day; a day off still takes one. Today asks for a
 *  check that is already open, and then for the current skill's, so those two
 *  choose their day first. It looks as far ahead as it must. */
export function checkDays(input: { records: Record<string, SkillRecord>; today: Day; testOn: Day | null; stopped: boolean; currentId: string }): CheckDay[] {
  const { records, today, testOn, stopped, currentId } = input;
  const waiting = Object.entries(records).flatMap(([skillId, record]) => {
    const opens = followUpOpensOn(record);
    return opens && !record.followup?.finishedOn ? [{ skillId, opens, from: opens < today ? today : opens, begun: Boolean(record.followup) }] : [];
  });
  waiting.sort((a, b) => Number(b.begun) - Number(a.begun) || Number(b.skillId === currentId) - Number(a.skillId === currentId) || a.from.localeCompare(b.from) || a.opens.localeCompare(b.opens) || a.skillId.localeCompare(b.skillId));
  const taken = new Set<Day>(testOn ? [testOn] : []);
  return waiting.map(({ skillId, opens, from, begun }) => {
    let day = from;
    while (taken.has(day) || (stopped && !begun && day === today)) day = addDays(day, 1);
    taken.add(day);
    return { skillId, opens, day };
  });
}

/** The next seven days, starting today. */
export function planWeek(input: {
  today: Day;
  prefs: Preferences;
  current: SkillLite;
  upNext: SkillLite[];
  records: Record<string, SkillRecord>;
  titles: Record<string, string>;
  /** The child chose to stop for today. */
  stopped?: boolean;
}): PlanItem[] {
  const { today, prefs, current, upNext, records, titles, stopped = false } = input;

  const dueOn = new Map(checkDays({ records, today, testOn: prefs.testOn, stopped, currentId: current.id }).map((c) => [c.day, c.skillId]));

  // Every sitting still to come, in order: the rest of this skill, then the next ones.
  const queue: Omit<PlanItem, "day">[] = [];
  const work = (skill: SkillLite, part: string, why: string) => queue.push({ skillId: skill.id, title: `${skill.title}: ${part}`, name: skill.title, part, why, kind: "work" });
  const next = nextFor(records[current.id] ?? emptyRecord(), today);
  if (next.kind === "recover") work(current, "Recovery Session", "One idea to fix, then a fresh check.");
  if (next.kind === "step" && next.step !== "followup") {
    const at = SITTINGS.findIndex((steps) => steps.includes(next.step));
    SITTING_WORDS.slice(at).forEach((s, i) =>
      work(current, i === 0 ? restOfSitting(next.step, at) : s.title, i === 0 ? "This is where you are now." : s.why),
    );
  }
  for (const skill of upNext) for (const s of SITTING_WORDS) work(skill, s.title, s.why);

  return Array.from({ length: 7 }, (_, offset): PlanItem => {
    const day = addDays(today, offset);
    const rest = (part: string, why: string): PlanItem => ({ day, skillId: null, title: part, name: null, part, why, kind: "rest" });
    if (prefs.testOn === day)
      return { day, skillId: null, title: "School Test", name: "School Test", part: "No New Work", why: "Read through your Proof Pages in the morning.", kind: "test" };
    const due = dueOn.get(day);
    const dueName = due ? (titles[due] ?? "This Skill") : "";
    if (due)
      return { day, skillId: due, title: `${dueName}: ${CHECK_AGAIN}`, name: dueName, part: CHECK_AGAIN, why: "Two new questions, about a week after the first check.", kind: "check" };
    if (offset === 0 && (stopped || finishedToday(records[current.id] ?? emptyRecord(), today)))
      return rest("Done for Today", stopped ? "You stopped here. The rest is waiting for you." : "You finished today’s part.");
    if (!prefs.days.includes(weekdayIndex(day))) return rest("Rest Day", "You chose this day off.");
    const job = queue.shift();
    return job ? { day, ...job } : rest("Rest Day", "Your plan for this chapter is done.");
  });
}

/** Every answer except the Starting Check, which the child is told has no marks. */
function countedAnswers(record: SkillRecord): Answer[] {
  return [
    ...record.practise,
    ...record.apply,
    ...record.fix,
    ...(record.check?.answers ?? []),
    ...(record.followup?.answers ?? []),
  ];
}

export type SundayPage = {
  sunday: Day;
  from: Day;
  daysPractised: number;
  /** Which days those were, with Monday as 0. */
  practisedOn: number[];
  /** Questions after the Starting Check, and how they went. */
  answered: number;
  alone: number;
  withHelp: number;
  /** `apart`: the days between the two checks, or 0 after the first one. */
  proved: { skillId: string; again: boolean; on: Day; apart: number }[];
  notYet: string[];
};

/** The week that ended on the latest Sunday, Monday to Sunday. */
export function sundayPage(records: Record<string, SkillRecord>, today: Day): SundayPage {
  const sunday = latestSunday(today);
  const from = addDays(sunday, -6);
  const inWeek = (day: Day | undefined): day is Day => Boolean(day && day >= from && day <= sunday);

  const answers = Object.values(records).flatMap(countedAnswers).filter((a) => inWeek(a.on));
  const days = new Set([...answers, ...Object.values(records).flatMap((r) => r.start).filter((a) => inWeek(a.on))].map((a) => a.on));
  const page: SundayPage = {
    sunday,
    from,
    daysPractised: days.size,
    practisedOn: [...days].map((day) => daysBetween(from, day)).sort((a, b) => a - b),
    answered: answers.length,
    alone: countAlone(answers),
    withHelp: countRight(answers) - countAlone(answers),
    proved: [],
    notYet: [],
  };
  for (const [skillId, record] of Object.entries(records)) {
    if (inWeek(record.followup?.finishedOn)) {
      if (passedFollowUp(record)) page.proved.push({ skillId, again: true, on: record.followup!.finishedOn!, apart: daysBetween(record.check!.finishedOn!, record.followup!.finishedOn!) });
      else page.notYet.push(skillId);
    } else if (inWeek(record.check?.finishedOn)) {
      if (passedCheck(record)) page.proved.push({ skillId, again: false, on: record.check!.finishedOn!, apart: 0 });
      else page.notYet.push(skillId);
    }
  }
  // What was done twice comes first, whatever order the record is in.
  page.proved.sort((a, b) => Number(b.again) - Number(a.again));
  return page;
}
