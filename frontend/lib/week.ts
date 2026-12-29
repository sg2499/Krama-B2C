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

  const dueOn = new Map<Day, string>();
  for (const [skillId, record] of Object.entries(records)) {
    const opens = followUpOpensOn(record);
    if (opens && !record.followup?.finishedOn) dueOn.set(opens < today ? today : opens, skillId);
  }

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
  /** Second checks not done yet, by the day they open. */
  comingUp: { skillId: string; on: Day }[];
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
    comingUp: [],
  };
  for (const [skillId, record] of Object.entries(records)) {
    if (inWeek(record.followup?.finishedOn)) {
      if (passedFollowUp(record)) page.proved.push({ skillId, again: true, on: record.followup!.finishedOn!, apart: daysBetween(record.check!.finishedOn!, record.followup!.finishedOn!) });
      else page.notYet.push(skillId);
    } else if (inWeek(record.check?.finishedOn)) {
      if (passedCheck(record)) page.proved.push({ skillId, again: false, on: record.check!.finishedOn!, apart: 0 });
      else page.notYet.push(skillId);
    }
    const opens = followUpOpensOn(record);
    if (opens && !record.followup?.finishedOn) page.comingUp.push({ skillId, on: opens });
  }
  // What was done twice comes first, whatever order the record is in.
  page.proved.sort((a, b) => Number(b.again) - Number(a.again));
  page.comingUp.sort((a, b) => a.on.localeCompare(b.on));
  return page;
}
