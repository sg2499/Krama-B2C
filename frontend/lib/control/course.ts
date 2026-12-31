import type { Day } from "../dates";
import { STEPS, STEP_SIZE } from "../path";
import { CHAPTERS } from "../sample/course";
import type { Skill } from "../types";

/**
 * When a chapter may be opened to children. Three separate facts, and all three
 * are needed: its questions are approved, the academic reviewer has signed it
 * off on a known day, and every skill has enough questions for its whole path. The
 * real Krama Control opens them (components/desk/Chapter.tsx); this outline only shows
 * what is missing.
 */
export type Facts = {
  approved: { done: number; of: number };
  signedOffOn: Day | null;
  skills: { done: number; of: number };
};
export type ChapterRow = { id: string; name: string; facts: Facts };

/** The questions one child can need in a skill: one of each step's, and two
 *  more that they have never seen, for a fresh check if one goes wrong. */
export function questionsNeeded(practice: number): number {
  return STEPS.reduce((sum, step) => sum + (step === "practise" ? practice : STEP_SIZE[step]), 0) + STEP_SIZE.check;
}
export function hasEnough(skill: Skill, practice: number): boolean {
  const questions = skill.content?.questions ?? [];
  const has = (step: string) => questions.filter((q) => q.step === step).length;
  const steps = STEPS.filter((step) => step !== "learn").every((step) => has(step) >= (step === "practise" ? practice : STEP_SIZE[step]));
  return steps && questions.length >= questionsNeeded(practice);
}

/** The real course, as it is in this outline. Its questions are drafts, so none
 *  is approved and no chapter is signed off. The loader brings both in H2. */
export function realChapters(practice: number): ChapterRow[] {
  return CHAPTERS.map((c) => ({
    id: c.id,
    name: `${c.number}. ${c.title}`,
    facts: {
      approved: { done: 0, of: c.skills.reduce((sum, s) => sum + (s.content?.questions.length ?? 0), 0) },
      signedOffOn: null,
      skills: { done: c.skills.filter((s) => hasEnough(s, practice)).length, of: c.skills.length },
    },
  }));
}

/** What is still missing, in words. Nothing loaded is never "all of it done". */
export function missing(f: Facts): string[] {
  const all = (x: { done: number; of: number }) => x.of > 0 && x.done >= x.of;
  return [...(all(f.approved) ? [] : ["every question approved"]), ...(f.signedOffOn ? [] : ["the sign-off, with its date"]), ...(all(f.skills) ? [] : ["enough questions in every skill"])];
}
