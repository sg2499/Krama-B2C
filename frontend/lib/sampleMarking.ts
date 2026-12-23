import type { Question } from "./types";

/**
 * Marks the sample questions in this outline, and nothing else. From H2 on,
 * marking is done by the server with an exact copy of the school version's
 * rules, and this file goes.
 */
export type Mark = { right: boolean; reason?: "not-simplest" | "not-a-fraction" | "unit" };

function divisor(a: number, b: number): number {
  return b === 0 ? Math.abs(a) : divisor(b, a % b);
}

/** The units a sample question can ask for. */
export const MEASURE_UNITS = ["cm", "cm²"] as const;

function measured(given: string): { number: number; unit: string } | null {
  const match = /^\s*(\d{1,6})\s*(cm²|cm)\s*$/.exec(given);
  return match ? { number: Number(match[1]), unit: match[2]! } : null;
}

export function isMeasured(given: string): boolean {
  return measured(given) !== null;
}

export function markSample(question: Question, given: string): Mark {
  if (question.kind === "choice") return { right: given === question.answer };
  if (question.kind === "measure") {
    const [mine, wanted] = [measured(given), measured(question.answer)];
    if (!mine || !wanted || mine.number !== wanted.number) return { right: false };
    return mine.unit === wanted.unit ? { right: true } : { right: false, reason: "unit" };
  }

  const match = /^\s*(\d{1,6})\s*\/\s*(\d{1,6})\s*$/.exec(given);
  if (!match || Number(match[2]) === 0) return { right: false, reason: "not-a-fraction" };
  const [top, bottom] = [Number(match[1]), Number(match[2])];
  const [wantTop, wantBottom] = question.answer.split("/").map(Number) as [number, number];
  if (top * wantBottom !== bottom * wantTop) return { right: false };
  if (question.simplest && divisor(top, bottom) !== 1) return { right: false, reason: "not-simplest" };
  return { right: true };
}

/** An answer that cannot be a fraction at all. It is handed back to the child
 *  before it is marked, so it is never saved and never costs a try. From H2 on
 *  this stays with the answer box: the marker itself is an exact copy of the
 *  school version's and is not changed for it. */
export function isOverZero(question: Question, given: string): boolean {
  return question.kind === "fraction" && /^\s*\d+\s*\/\s*0+\s*$/.test(given);
}

export const OVER_ZERO = "The bottom number can’t be 0, because nothing can be cut into 0 equal parts. Change it. This didn’t use up a try.";
/** In a check: what to put right, and no Maths. */
export const OVER_ZERO_IN_CHECK = "The bottom number can’t be 0. Change it, and then save. Nothing has been saved yet.";

/** The answer as a person reads it: the words of a choice, not its letter. */
export function answerText(question: Question, given: string): string {
  if (question.kind !== "choice") return given;
  return question.choices?.find((c) => c.id === given)?.text ?? given;
}
