import type { StepKey } from "./types";

/** What each step is for, in words a Class 5 child reads. */
export const STEP_LINE: Record<StepKey, string> = {
  start: "Two questions to see where to begin. No marks.",
  learn: "One idea, one picture, one worked example.",
  practise: "Three questions. Help is open.",
  apply: "One question from daily life.",
  fix: "One question on the idea underneath.",
  check: "Two new questions, on your own. Maths help is closed.",
  followup: "Two more, about a week later. This is the one that proves it.",
};

export const STEP_ACTION: Record<StepKey, string> = {
  start: "Begin the Starting Check",
  learn: "Read the Lesson",
  practise: "Start Practising",
  apply: "Try the Daily Life Question",
  fix: "Fix the Wobbly Part",
  check: "Check Alone",
  followup: "Check Again",
};
