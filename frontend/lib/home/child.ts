import { formatDayLong } from "../dates";
import { testLine } from "../today";

/** The child who is signed in, as the server tells it. No page works any of it out. */
export type Me = {
  id: string;
  firstName: string;
  board: string;
  classLevel: string;
  /** The child's day: India's, and later for a made-up child who was sent ahead. */
  today: string;
  /** The first questions have been answered. */
  met: boolean;
  isTest: boolean;
};
export type Chapter = { id: number; number: number; title: string };
export type Subject = { courseId: number; subject: string; chapterId: number | null; testOn: string | null; chapters: Chapter[] };
export type Choices = { language: "english" | "hinglish"; days: number[]; minutes: 10 | 15 | 20; subjects: Subject[] };

/** What is sent back: the choices themselves, without the lists they were made from. */
export const toSend = (c: Choices) => ({
  language: c.language,
  days: c.days,
  minutes: c.minutes,
  subjects: c.subjects.map(({ courseId, chapterId, testOn }) => ({ courseId, chapterId, testOn })),
});

export const chapterOf = (s: Subject): Chapter | null => s.chapters.find((c) => c.id === s.chapterId) ?? null;

const NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const FROM_MONDAY = [1, 2, 3, 4, 5, 6, 0];

/** "Every day", "Monday to Friday", "Monday, Wednesday and Friday". */
export function daysInWords(days: readonly number[]): string {
  const on = FROM_MONDAY.filter((d) => days.includes(d));
  if (on.length === 7) return "Every day";
  const first = FROM_MONDAY.indexOf(on[0]!);
  const inARow = on.every((d, i) => d === FROM_MONDAY[first + i]);
  const names = on.map((d) => NAMES[d]!);
  if (on.length > 2 && inARow) return `${names[0]} to ${names.at(-1)}`;
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]!;
}

/** A subject's line on Today. */
export function subjectLine(s: Subject, today: string): string {
  const chapter = chapterOf(s);
  const at = chapter ? `Chapter ${chapter.number}, ${chapter.title}` : "No chapter chosen yet";
  const test = testLine(s.testOn, today);
  return test ? `${at}. ${test}` : at;
}

/** The strip of a made-up child. */
export const testStrip = (today: string): string => `Test family. Today is ${formatDayLong(today)}.`;
