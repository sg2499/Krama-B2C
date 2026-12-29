import { FOLLOW_UP_DAYS, STEPS, STEP_NAME, STEP_SIZE } from "./path";
import type { StepKey } from "./types";

const WORDS = ["No", "One", "Two", "Three", "Four", "Five"];
/** "Two questions": counted from the rules of the path, so this page can't
 *  promise a number the child doesn't meet. */
function questions(step: StepKey): string {
  const n = STEP_SIZE[step];
  return `${WORDS[n] ?? n} ${n === 1 ? "question" : "questions"}`;
}

const LINE: Record<StepKey, string> = {
  start: `${questions("start")} before any teaching, to see where to begin. No marks.`,
  learn: "One short lesson: one idea, one picture, one example.",
  practise: `${questions("practise")}. A wrong answer brings a hint, then one short question, then the answer, explained.`,
  apply: `${questions("apply")} that uses the idea in daily life.`,
  fix: `${questions("fix")} on the older idea underneath. It comes only when practice shows a wobble.`,
  check: `${questions("check")} your child hasn’t seen, with no help on them.`,
  followup: `${questions("followup")} more, ${FOLLOW_UP_DAYS} days later, also alone. Right again, and the skill is Mastered.`,
};

/** The seven steps as a parent needs them told. */
export const STEPS_FOR_PARENTS = STEPS.map((step) => ({ step, name: STEP_NAME[step], line: LINE[step] }));
