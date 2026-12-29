import type { Language } from "./types";

/** Where the child is when the Buddy is opened. */
export type Place = "today" | "learn" | "step" | "question" | "start" | "check" | "progress" | "any";

/** Things a child might want to say, ready to tap. Written the way a child
 *  would say them, and never more than four. They fit any subject: a question
 *  about one idea comes with the skill it belongs to (canAsk). */
export const CHIPS: Record<Place, Record<Language, string[]>> = {
  today: {
    english: ["What should I do now?", "Why this skill?", "I have a test coming up", "I don’t feel like it"],
    hinglish: ["Ab kya karna hai?", "Yeh kyun padhna hai?", "Mera test aane wala hai", "Mann nahi hai"],
  },
  learn: {
    english: ["Say it another way", "Why this skill?", "This is hard"],
    hinglish: ["Doosre tareeke se samjhao", "Yeh kyun padhna hai?", "Yeh mushkil hai"],
  },
  /** Between questions: the end of a step, or the door of a check. */
  step: {
    english: ["What should I do now?", "I’m nervous", "I need a break"],
    hinglish: ["Ab kya karna hai?", "Tension ho rahi hai", "Break chahiye"],
  },
  question: {
    english: ["Give me a hint", "This is hard", "Just tell me the answer", "I need a break"],
    hinglish: ["Hint do", "Yeh mushkil hai", "Seedha jawab bata do", "Break chahiye"],
  },
  start: {
    english: ["What if I get it wrong?", "Why this skill?", "I need a break"],
    hinglish: ["Galat ho gaya toh?", "Yeh kyun padhna hai?", "Break chahiye"],
  },
  check: {
    english: ["I’m nervous", "What if I get it wrong?", "I need a break"],
    hinglish: ["Tension ho rahi hai", "Galat ho gaya toh?", "Break chahiye"],
  },
  progress: {
    english: ["What am I good at?", "What needs work?", "What should I do now?"],
    hinglish: ["Mujhe kya achhe se aata hai?", "Kis par kaam karna hai?", "Ab kya karna hai?"],
  },
  any: {
    english: ["What should I do now?", "What am I good at?", "I have a test coming up", "Tell me a joke"],
    hinglish: ["Ab kya karna hai?", "Mujhe kya achhe se aata hai?", "Mera test aane wala hai", "Ek joke sunao"],
  },
};

/** The suggestions for a page. Beside a lesson, the skill's own comes first. */
export function chipsAt(place: Place, language: Language, canAsk?: Record<Language, string>): string[] {
  return place === "learn" && canAsk ? [canAsk[language], ...CHIPS.learn[language]] : CHIPS[place][language];
}
