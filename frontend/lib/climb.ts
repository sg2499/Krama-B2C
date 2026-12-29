import { STEPS, STEP_NAME, type StepState } from "./path";
import type { StepKey } from "./types";

/**
 * The climb: the seven steps of a skill as one picture, with a light on the
 * step the child has reached. There is one still picture for each place the
 * light can be, so nothing is drawn on the child's own device. The picture
 * shows what the record says and nothing more: a step still to come is dark.
 */
export type Climb = {
  /** The step the light rests on, 0 to 6. It is also the picture to show. */
  at: number;
  /** That step is waiting for the child. Without this it is one already done. */
  now: boolean;
  /** `done`: finished, so not one that was never needed. `tick`: done, and the
   *  light has moved on from it. */
  steps: { step: StepKey; lit: boolean; done: boolean; tick: boolean }[];
  /** The picture in words, for a child who hears the page. */
  said: string;
};

export function climbOf(states: Record<StepKey, StepState>): Climb {
  const here = STEPS.findIndex((step) => states[step] === "now");
  const at = here >= 0 ? here : Math.max(0, STEPS.findLastIndex((step) => states[step] === "done" || states[step] === "skipped"));
  const said = [`${STEPS.filter((step) => states[step] === "done").length} of ${STEPS.length} steps done.`];
  for (const step of STEPS) if (states[step] === "skipped") said.push(`${STEP_NAME[step]} was not needed.`);
  if (here >= 0) said.push(`You are on ${STEP_NAME[STEPS[here]!]}.`);
  return { at, now: here >= 0, steps: STEPS.map((step, i) => ({ step, lit: i <= at, done: states[step] === "done", tick: states[step] === "done" && i !== at })), said: said.join(" ") };
}

/** Where things sit in the pictures, in hundredths of their width and height.
 *  They are measured from the pictures, so a new set of pictures needs new ones. */
export const CLIMB_LABELS: readonly (readonly [left: number, top: number])[] = [
  [13.6, 77.8],
  [24, 70.2],
  [34.4, 62.5],
  [44.8, 54.8],
  [55.2, 47.1],
  [65.6, 39.4],
  [76, 31.7],
];
export const CLIMB_LIGHT: readonly (readonly [left: number, top: number])[] = [
  [15.66, 64.78],
  [26.06, 57.1],
  [36.46, 49.43],
  [46.86, 41.75],
  [57.26, 34.07],
  [67.67, 26.39],
  [78.07, 18.71],
];
