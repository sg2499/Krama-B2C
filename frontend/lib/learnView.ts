import type { Day } from "./dates";
import { finishedToday, statusOf } from "./path";
import { CHAPTERS } from "./sample/course";
import type { TodayJob } from "./today";
import type { Chapter, SkillRecord } from "./types";
import type { SkillLite } from "./week";

/** What Learn and a chapter show. The day's job is decided in lib/today.ts, and
 *  nothing here changes it. */

type Records = Record<string, SkillRecord>;
export type Counts = { skills: number; mastered: number; learning: number };

export function countsIn(chapter: Chapter, records: Records, today: Day): Counts {
  const all = chapter.skills.map((s) => statusOf(records[s.id], today));
  return { skills: chapter.size, mastered: all.filter((s) => s === "mastered").length, learning: all.filter((s) => s !== "mastered" && s !== "not-started").length };
}

/** For a chapter in the list. Where nothing has happened, nothing is said. */
export const countWords = ({ mastered, learning }: Counts): string => [mastered ? `${mastered} Mastered` : "", learning ? `${learning} in Progress` : ""].filter(Boolean).join(", ");

export type Lead = {
  chapter: Chapter;
  /** Where the class is, said only as it is. */
  where: string;
  skill: SkillLite;
  /** The words above the skill's name. */
  label: "Up next" | "You are on" | "Finished today" | "Mastered";
};

/** The chapter at the top of Learn: the one that holds today's work. A class
 *  may be on another one, and then the page says so. */
export function leadOf(input: { job: TodayJob; classChapterId: string; records: Records; today: Day }): Lead {
  const { job, classChapterId, records, today } = input;
  const chapter = CHAPTERS.find((c) => c.skills.some((s) => s.id === job.skill.id))!;
  const mine = CHAPTERS.find((c) => c.id === classChapterId);
  const status = statusOf(records[job.skill.id], today);
  return {
    chapter,
    where: !mine ? "" : mine.id === chapter.id ? "Your class is on this chapter." : `Your class is on Chapter ${mine.number}, ${mine.title}.`,
    skill: job.skill,
    label: status === "not-started" ? "Up next" : status !== "mastered" ? "You are on" : finishedToday(records[job.skill.id]!, today) ? "Finished today" : "Mastered",
  };
}

export type ChapterCard = Pick<TodayJob, "heading" | "detail" | "action" | "href" | "skill"> & { label: "Your next step" | "Today" };

/** Today's own job, on the chapter that holds it. Null on every other chapter. */
export function chapterCard(chapter: Chapter, job: TodayJob): ChapterCard | null {
  if (!chapter.skills.some((s) => s.id === job.skill.id)) return null;
  const { heading, detail, action, href, skill } = job;
  return { heading, detail, action, href, skill, label: job.kind === "work" || job.kind === "check-open" ? "Your next step" : "Today" };
}

/** How many go in the first of two columns. */
export const halfOf = (count: number): number => Math.ceil(count / 2);
