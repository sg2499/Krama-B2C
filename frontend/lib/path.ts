import { addDays } from "./dates";
import type { Day } from "./dates";
import type { Answer, CheckRecord, SkillRecord, StepKey } from "./types";

/**
 * The rules of the learning path. They decide what a child does next, when
 * help is closed and when a skill counts as Mastered. No AI takes part.
 *
 * In this outline they run in the browser on sample data. In the finished
 * product the server applies them, so a closed check stays closed on every
 * page and every device.
 */

export const STEPS: readonly StepKey[] = ["start", "learn", "practise", "apply", "fix", "check", "followup"];

export const STEP_NAME: Record<StepKey, string> = {
  start: "Starting Check",
  learn: "Learn",
  practise: "Practise",
  apply: "Apply",
  fix: "Fix",
  check: "Check Alone",
  followup: "Check Again",
};

/** How the steps are shared out over days. Today, the weekly plan and the Buddy
 *  all read this, so none of them can name different work. */
export const SITTINGS: readonly (readonly StepKey[])[] = [
  ["start", "learn"],
  ["practise", "apply", "fix"],
  ["check", "followup"],
];

/** The step that comes after this one on the same day. Fix is left out because
 *  it is only sometimes needed, and Check Again because it is a week away. */
export function thenToday(step: StepKey): StepKey | null {
  return step === "start" ? "learn" : step === "practise" ? "apply" : null;
}

/** How many questions each step holds. Learn is a lesson, so it has none. */
export const STEP_SIZE: Record<StepKey, number> = {
  start: 2,
  learn: 0,
  practise: 3,
  apply: 1,
  fix: 1,
  check: 2,
  followup: 2,
};

export const FOLLOW_UP_DAYS = 7;

/** The minutes a day a parent can choose. */
export const MINUTES = [10, 15, 20] as const;
/** Minutes without an answer before the Buddy says one quiet word. */
export const QUIET_MINUTES = 1;

export type Next =
  | { kind: "step"; step: StepKey }
  /** Passed the first check; the second opens on `opensOn`. */
  | { kind: "wait"; opensOn: Day }
  /** A check was not passed: a Recovery Session comes before a fresh check. */
  | { kind: "recover" }
  /** Recovered; a fresh check needs two questions this child has not seen. */
  | { kind: "fresh-check" }
  | { kind: "mastered" };

export type SkillStatus = "not-started" | "learning" | "not-yet" | "proved-once" | "ready-again" | "mastered";

export const STATUS_NAME: Record<SkillStatus, string> = {
  "not-started": "Not Started",
  learning: "Learning",
  "not-yet": "Not There Yet",
  "proved-once": "Proved Once",
  "ready-again": "Ready to Check Again",
  mastered: "Mastered",
};

export function emptyRecord(): SkillRecord {
  return { start: [], practise: [], apply: [], fix: [] };
}

function finished(check: CheckRecord | undefined): check is CheckRecord & { finishedOn: Day } {
  return Boolean(check?.finishedOn);
}

function allRight(check: CheckRecord, size: number): boolean {
  return check.answers.length === size && check.answers.every(isAlone);
}

export function passedCheck(record: SkillRecord): boolean {
  return finished(record.check) && allRight(record.check, STEP_SIZE.check);
}

export function passedFollowUp(record: SkillRecord): boolean {
  return finished(record.followup) && allRight(record.followup, STEP_SIZE.followup);
}

/** Fix is offered only when practice showed a likely gap: an answer that took
 *  more than one try, or needed help. */
export function needsFix(record: SkillRecord): boolean {
  return [...record.practise, ...record.apply].some((a) => !isAlone(a));
}

export function followUpOpensOn(record: SkillRecord): Day | null {
  return passedCheck(record) ? addDays(record.check!.finishedOn!, FOLLOW_UP_DAYS) : null;
}

export function nextFor(record: SkillRecord, today: Day): Next {
  if (record.start.length < STEP_SIZE.start) return { kind: "step", step: "start" };
  if (!record.learnedOn) return { kind: "step", step: "learn" };
  if (record.practise.length < STEP_SIZE.practise) return { kind: "step", step: "practise" };
  if (record.apply.length < STEP_SIZE.apply) return { kind: "step", step: "apply" };
  if (needsFix(record) && record.fix.length < STEP_SIZE.fix) return { kind: "step", step: "fix" };
  if (!finished(record.check)) return { kind: "step", step: "check" };
  if (!passedCheck(record)) return record.recoveredOn ? { kind: "fresh-check" } : { kind: "recover" };
  if (!finished(record.followup)) {
    const opensOn = followUpOpensOn(record)!;
    return today < opensOn ? { kind: "wait", opensOn } : { kind: "step", step: "followup" };
  }
  if (passedFollowUp(record)) return { kind: "mastered" };
  return record.recoveredOn ? { kind: "fresh-check" } : { kind: "recover" };
}

export function statusOf(record: SkillRecord | undefined, today: Day): SkillStatus {
  if (!record || record.start.length === 0) return "not-started";
  const next = nextFor(record, today);
  if (next.kind === "mastered") return "mastered";
  if (next.kind === "wait") return "proved-once";
  if (next.kind === "recover" || next.kind === "fresh-check") return "not-yet";
  return next.step === "followup" ? "ready-again" : "learning";
}

export type StepState = "done" | "now" | "later" | "skipped";

/** What each of the seven steps looks like right now. */
export function stepStates(record: SkillRecord, today: Day): Record<StepKey, StepState> {
  const next = nextFor(record, today);
  const here = next.kind === "step" ? next.step : next.kind === "wait" ? "followup" : null;
  const states = {} as Record<StepKey, StepState>;
  const hereIndex = here ? STEPS.indexOf(here) : STEPS.length;
  STEPS.forEach((step, index) => {
    if (step === here) states[step] = next.kind === "wait" ? "later" : "now";
    else if (index < hereIndex) states[step] = "done";
    else states[step] = "later";
  });
  if (states.fix === "done" && record.fix.length === 0) states.fix = "skipped";
  if (next.kind === "recover" || next.kind === "fresh-check") {
    states[finished(record.followup) ? "followup" : "check"] = "now";
    if (!finished(record.followup)) states.followup = "later";
  }
  return states;
}

/** The skill whose check is open, if any. While one is open every kind of help
 *  is closed: hints, lessons, the Buddy, Recovery Sessions and Proof Pages. */
export function openCheck(records: Record<string, SkillRecord>): { skillId: string; step: "check" | "followup" } | null {
  for (const [skillId, record] of Object.entries(records)) {
    if (record.check && !record.check.finishedOn) return { skillId, step: "check" };
    if (record.followup && !record.followup.finishedOn) return { skillId, step: "followup" };
  }
  return null;
}

/** Today's sitting is over and the next one has not been begun. Today says "then
 *  you are done for today", so from here on every page has to mean it. A child
 *  who carries on anyway has begun the next sitting, and it is work again. */
export function partDoneToday(record: SkillRecord, today: Day): boolean {
  const next = nextFor(record, today);
  if (next.kind !== "step") return false;
  if (next.step === "practise") return record.practise.length === 0 && record.learnedOn === today;
  if (next.step === "check") return !record.check && [...record.apply, ...record.fix].at(-1)?.on === today;
  return false;
}

/** Today's one job is finished: nothing more is asked of the child until tomorrow. */
export function finishedToday(record: SkillRecord, today: Day): boolean {
  if (partDoneToday(record, today)) return true;
  if (nextFor(record, today).kind === "step" || nextFor(record, today).kind === "recover") return false;
  return [record.check?.finishedOn, record.followup?.finishedOn, record.recoveredOn].includes(today);
}

/** Right, on the first try, with no help opened. The one meaning of "alone" that
 *  every page uses, so no two pages can disagree about the same answer. */
export function isAlone(answer: Answer): boolean {
  return answer.right && !answer.helped && answer.tries <= 1;
}

export function countAlone(answers: Answer[]): number {
  return answers.filter(isAlone).length;
}

export function countRight(answers: Answer[]): number {
  return answers.filter((a) => a.right).length;
}
