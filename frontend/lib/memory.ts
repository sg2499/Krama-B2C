import { STEP_NAME, countAlone, emptyRecord, isAlone, nextFor, partDoneToday, statusOf, thenToday } from "./path";
import { daysBetween, type Day } from "./dates";
import type { Answer, Preferences, SkillRecord } from "./types";

/**
 * What the Buddy knows about the child: worked out by rule from the child's own
 * answers, every time it is asked. Nothing here is guessed and nothing is kept
 * twice. In the finished product this is the "learner picture", and it waits
 * for the lawyer's opinion on children's data (claude/B2C_MASTER_PLAN, gate 1).
 */
export type Learner = {
  mastered: string[];
  provedOnce: string[];
  notYet: string[];
  /** The skill in hand, and the name of its next step. */
  current: string;
  step: string | null;
  /** The step that follows it on the same day, if one does. */
  then: string | null;
  /** Today's part is finished, and the next step can wait. */
  doneToday: boolean;
  /** In the current skill, after the Starting Check. */
  answered: number;
  alone: number;
  withHelp: number;
  /** Whole days since the last answer; null when there is none. */
  daysAway: number | null;
  /** Days to the school test; null when none is set. */
  testIn: number | null;
};

function counted(record: SkillRecord): Answer[] {
  return [...record.practise, ...record.apply, ...record.fix, ...(record.check?.answers ?? []), ...(record.followup?.answers ?? [])];
}

export function learnerFrom(input: { records: Record<string, SkillRecord>; titles: Record<string, string>; currentId: string; today: Day; prefs: Preferences }): Learner {
  const { records, titles, currentId, today, prefs } = input;
  const mine = Object.entries(records).filter(([id]) => titles[id]);
  const withStatus = (...wanted: string[]) => mine.filter(([, r]) => wanted.includes(statusOf(r, today))).map(([id]) => titles[id]!);
  const record = records[currentId] ?? emptyRecord();
  const next = nextFor(record, today);
  const answers = counted(record);
  const after = next.kind === "step" ? thenToday(next.step) : null;
  const days = mine.flatMap(([, r]) => [...r.start, ...counted(r)].map((a) => a.on)).sort();
  const last = days.at(-1);
  return {
    mastered: withStatus("mastered"),
    provedOnce: withStatus("proved-once", "ready-again"),
    notYet: withStatus("not-yet"),
    current: titles[currentId] ?? "",
    step: next.kind === "step" ? STEP_NAME[next.step] : next.kind === "recover" ? "Recovery Session" : null,
    then: after ? STEP_NAME[after] : null,
    doneToday: partDoneToday(record, today),
    answered: answers.length,
    alone: countAlone(answers),
    withHelp: answers.filter((a) => a.right && !isAlone(a)).length,
    daysAway: last ? daysBetween(last, today) : null,
    testIn: prefs.testOn && prefs.testOn >= today ? daysBetween(today, prefs.testOn) : null,
  };
}

/** How many answers in a row, ending with the latest, were the child's alone. */
export function aloneStreak(record: SkillRecord): number {
  const answers = [...record.practise, ...record.apply, ...record.fix];
  let run = 0;
  for (const answer of answers.reverse()) {
    if (!isAlone(answer)) break;
    run += 1;
  }
  return run;
}


export function listOf(names: string[], and: string): string {
  return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} ${and} ${names.at(-1)}`;
}
