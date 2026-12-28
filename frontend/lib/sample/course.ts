import type { Chapter, Question, Skill } from "../types";
import { EQUIVALENT_FRACTIONS, PERIMETER_AND_AREA } from "./questions";

/** CBSE Class 5 Mathematics: the real chapter names and, for the two chapters
 *  used in this outline, the real skill names. */

function skills(chapter: number, titles: string[], loaded: Record<number, Skill>): Skill[] {
  return titles.map((title, index) => loaded[index + 1] ?? { id: `c${chapter}-s${index + 1}`, title });
}

const FRACTION_SKILLS = [
  "Equal Parts and the Same Whole",
  "Fraction Notation and Vocabulary",
  "Unit Fractions and Piece Size",
  "Fractions of Sets and Quantities",
  "Compose and Complete One Whole",
  "Equivalent Fractions",
  "Generate Equivalent Fractions",
  "Compare Like Denominators",
  "Compare Like Numerators",
  "Compare Fractions With One Whole",
  "Fractions Greater Than One and Mixed Numbers",
  "Fractions on Number Lines",
  "Use One-Half as a Benchmark",
  "Compare Unlike Fractions",
  "Fraction Stories and Strategic Reasoning",
];

const QUILT_SKILLS = [
  "Perimeter and Area",
  "Perimeter of Polygons and Irregular Outlines",
  "Perimeter of Rectangles",
  "Perimeter of Squares",
  "Area as Unit Squares and Patches",
  "Area of Rectangles",
  "Area of Squares",
  "Missing Rectangle Dimensions From Area",
  "Missing Dimensions From Perimeter",
  "Composite Area by Joining and Subtracting",
  "Composite Perimeter and Exposed Edges",
  "Equal Area, Different Perimeters",
  "Equal Perimeter, Different Areas",
  "Approximate Area With Full and Half Squares",
  "Quilt, Tiling and Measurement Applications",
];

export const CHAPTERS: Chapter[] = [
  { id: "ch1", number: 1, title: "We the Travellers I", skills: [] },
  {
    id: "ch2",
    number: 2,
    title: "Fractions",
    skills: skills(2, FRACTION_SKILLS, { 6: { id: "equivalent-fractions", title: "Equivalent Fractions", content: EQUIVALENT_FRACTIONS } }),
  },
  { id: "ch3", number: 3, title: "Angles as Turns", skills: [] },
  { id: "ch4", number: 4, title: "We the Travellers II", skills: [] },
  { id: "ch5", number: 5, title: "Far and Near", skills: [] },
  { id: "ch6", number: 6, title: "The Dairy Farm", skills: [] },
  { id: "ch7", number: 7, title: "Shapes and Patterns", skills: [] },
  { id: "ch8", number: 8, title: "Weight and Capacity", skills: [] },
  { id: "ch9", number: 9, title: "Coconut Farm", skills: [] },
  { id: "ch10", number: 10, title: "Symmetrical Designs", skills: [] },
  {
    id: "ch11",
    number: 11,
    title: "Grandmother’s Quilt",
    skills: skills(11, QUILT_SKILLS, { 1: { id: "perimeter-and-area", title: "Perimeter and Area", content: PERIMETER_AND_AREA } }),
  },
  { id: "ch12", number: 12, title: "Racing Seconds", skills: [] },
  { id: "ch13", number: 13, title: "Animal Jumps", skills: [] },
  { id: "ch14", number: 14, title: "Maps and Locations", skills: [] },
  { id: "ch15", number: 15, title: "Data Through Pictures", skills: [] },
];

export const COURSE_NAME = "CBSE Class 5 Mathematics";
/** What a child calls it. */
export const SUBJECT_NAME = "Maths";

/** The skill the outline walks through, and the one that follows it. */
export const CURRENT_SKILL_ID = "equivalent-fractions";
export const UP_NEXT_SKILL_ID = "c2-s7";
export const COMING_SKILL_IDS = [UP_NEXT_SKILL_ID, "c2-s8"];

export function findChapter(id: string): Chapter | undefined {
  return CHAPTERS.find((c) => c.id === id);
}

export function findSkill(id: string): { skill: Skill; chapter: Chapter } | undefined {
  for (const chapter of CHAPTERS) {
    const skill = chapter.skills.find((s) => s.id === id);
    if (skill) return { skill, chapter };
  }
  return undefined;
}

export function questionById(skill: Skill, id: string): Question | undefined {
  return skill.content?.questions.find((q) => q.id === id);
}

export const TITLES: Record<string, string> = Object.fromEntries(
  CHAPTERS.flatMap((c) => c.skills.map((s) => [s.id, s.title])),
);
