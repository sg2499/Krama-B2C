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
  learn: "One short lesson: one idea, one picture to move, one worked example.",
  practise: `${questions("practise")}. A wrong answer brings a hint, then one short question from the Buddy, then the working.`,
  apply: `${questions("apply")} from daily life, such as sharing a roti or edging a mat.`,
  fix: `${questions("fix")} on the older idea underneath. It comes only when practice shows a wobble.`,
  check: `${questions("check")} your child hasn’t seen, with all Maths help closed.`,
  followup: `${questions("followup")} more, ${FOLLOW_UP_DAYS} days later, also alone. Right again, and the skill is Mastered.`,
};

/** The seven steps as a parent needs them told. */
export const STEPS_FOR_PARENTS = STEPS.map((step) => ({ step, name: STEP_NAME[step], line: LINE[step] }));
