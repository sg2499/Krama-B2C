import { daysBetween, formatDay, type Day } from "./dates";
import { followUpOpensOn, nextFor, passedCheck, passedFollowUp, statusOf, type SkillStatus } from "./path";
import type { SkillRecord } from "./types";

/**
 * What a Proof Page says and shows, from the record and nothing else. The
 * picture never claims more than was proved: gold is a check that was passed,
 * the light is on the last one passed, and there is a bead for every real day
 * between the two.
 */
export type Second = { kind: "done"; passed: boolean; gap: number; title: string } | { kind: "empty"; line: string };
export type ProofView = {
  status: SkillStatus;
  /** The one sentence at the top. */
  line: string;
  firstPassed: boolean;
  /** Null when the first check was not passed: there is no second one yet. */
  second: Second | null;
  light: "first" | "second" | null;
  /** The days between the two checks, or null when they were not both passed. */
  beads: number | null;
};

/** So many beads can still be counted. Above it there is a plain line. */
export const MOST_BEADS = 14;

const days = (n: number) => (n === 1 ? "1 day" : `${n} days`);
/** Kept on one line, wherever the sentence breaks. */
const day = (d: Day) => formatDay(d).replaceAll(" ", "\u00a0");

export function proofOf(record: SkillRecord, today: Day, name: string): ProofView | null {
  const first = record.check?.finishedOn;
  if (!first) return null;
  const next = nextFor(record, today);
  const firstPassed = passedCheck(record);
  const mastered = firstPassed && passedFollowUp(record);
  const again = record.followup?.finishedOn;
  const gap = again ? daysBetween(first, again) : 0;
  const line = mastered
    ? `${name} can do this alone: proved on ${day(first)}, and again ${days(gap)} later, on different questions.`
    : next.kind === "wait"
      ? `${name} did this alone once, on ${day(first)}. It counts as Mastered only after a second check, which opens on ${day(next.opensOn)}.`
      : next.kind === "step"
        ? `${name} did this alone once. The second check is open now.`
        : again && firstPassed
          ? `${name} did this alone on ${day(first)}, but it had faded by ${day(again)}. It isn’t Mastered, and the plan brings it back.`
          : `${name} can’t do this alone yet. The answers here show where it slipped, and the plan goes back to it.`;
  const second: Second | null = again
    ? { kind: "done", passed: mastered, gap, title: `Alone Again, ${gap} ${gap === 1 ? "Day" : "Days"} Later` }
    : firstPassed
      ? { kind: "empty", line: next.kind === "step" ? "The second check is open now." : `Two new questions open on ${day(followUpOpensOn(record)!)}. This part stays empty until then.` }
      : null;
  return { status: statusOf(record, today), line, firstPassed, second, light: mastered ? "second" : firstPassed ? "first" : null, beads: mastered ? gap : null };
}
