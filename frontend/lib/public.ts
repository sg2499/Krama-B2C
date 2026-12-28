import { PERIMETER_AND_AREA } from "./sample/questions";
import type { Skill } from "./types";

/**
 * What the public pages show from the course. Only server components read this
 * file, so a visitor's browser gets the few questions on the page and never the
 * rest. A question from any child's check must not be tried here: the tests
 * hold that line. In H8 these become questions kept for the public pages alone.
 */
const PUBLIC_SKILL = { id: "perimeter-and-area", title: "Perimeter and Area" } as const;

/** Try One Skill: one lesson and the three practice questions, nothing else. */
export const TRY_SKILL: Skill = {
  ...PUBLIC_SKILL,
  content: { ...PERIMETER_AND_AREA, questions: PERIMETER_AND_AREA.questions.filter((q) => q.step === "practise") },
};
