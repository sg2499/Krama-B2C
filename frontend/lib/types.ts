import type { Day } from "./dates";
import type { MINUTES } from "./path";

/** The seven steps of a skill, in the order a child climbs them. */
export type StepKey = "start" | "learn" | "practise" | "apply" | "fix" | "check" | "followup";

export type Choice = { id: string; text: string };

/** One short question the Buddy asks after a second wrong answer. It leads the
 *  child towards the idea and never contains the answer to the question. */
export type BuddyAsk = {
  ask: string;
  options: { text: string; right: boolean; reply: string }[];
};

export type Question = {
  id: string;
  step: Exclude<StepKey, "learn">;
  prompt: string;
  kind: "choice" | "fraction" | "measure";
  choices?: Choice[];
  /** A choice id, "3/4", or "36 cm²". */
  answer: string;
  simplest?: boolean;
  working: string;
  hint?: string;
  wrongNotes?: Record<string, string>;
  buddyAsk?: BuddyAsk;
};

export type Answer = {
  questionId: string;
  given: string;
  right: boolean;
  /** 1 when right first time. */
  tries: number;
  /** The hint, the Buddy or the working was used. */
  helped: boolean;
  on: Day;
};

/** A check taken alone. Open from the first question to the last answer. */
export type CheckRecord = { openedOn: Day; finishedOn?: Day; answers: Answer[] };

export type SkillRecord = {
  start: Answer[];
  learnedOn?: Day;
  practise: Answer[];
  apply: Answer[];
  fix: Answer[];
  check?: CheckRecord;
  followup?: CheckRecord;
  recoveredOn?: Day;
  /** Questions on which help was opened, noted when it opens, so leaving the
   *  question and coming back cannot turn it into a first-time answer. */
  helpedOn?: string[];
};

export type Lesson = {
  goal: string;
  before: string;
  idea: string;
  example: string;
  picture: "fraction" | "area";
};

export type Skill = {
  id: string;
  title: string;
  /** Set only for skills whose sample questions are loaded. */
  content?: {
    lesson: Lesson;
    startHint: string;
    earlierSkill: string;
    questions: Question[];
    askYourChild: string;
    /** What a child may want to ask the Buddy about this skill, ready to tap. */
    canAsk?: Record<Language, string>;
  };
};

export type Chapter = {
  id: string;
  number: number;
  title: string;
  /** How many skills the chapter has in the book. Learn and Progress both count
   *  with this, so they can't disagree. */
  size: number;
  /** The ones that are ready here. The outline has loaded two chapters. */
  skills: Skill[];
};

export type Language = "english" | "hinglish";

export type Preferences = {
  chapterId: string;
  /** Weekday numbers, 0 for Sunday. */
  days: number[];
  minutes: (typeof MINUTES)[number];
  testOn: Day | null;
};

/** A parent's answer about the Buddy. */
export type BuddyChoice = "on" | "off";
