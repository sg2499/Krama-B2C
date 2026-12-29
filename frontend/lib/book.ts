import type { Day } from "./dates";
import { statusOf, STATUS_NAME, type SkillStatus } from "./path";
import { CHAPTERS, findSkill } from "./sample/course";
import type { Chapter, SkillRecord } from "./types";

/**
 * What Progress shows: the whole book as one climb, a tower for every chapter
 * and a block for every skill. It counts the child's own record and nothing
 * else, for a book of any size.
 */
type Records = Record<string, SkillRecord>;
export type Tower = { id: string; number: number; title: string; blocks: SkillStatus[]; mastered: number };
export type Book = { towers: Tower[]; counts: { status: SkillStatus; name: string; count: number }[]; rows: number };

/** From the best to the one still to come. */
const ORDER: readonly SkillStatus[] = ["mastered", "proved-once", "ready-again", "learning", "not-yet", "not-started"];

export function bookOf(records: Records, today: Day, chapters: readonly Chapter[] = CHAPTERS): Book {
  const towers = chapters.map(({ id, number, title, size, skills }): Tower => {
    const blocks = Array.from({ length: size }, (_, i) => statusOf(skills[i] ? records[skills[i].id] : undefined, today));
    return { id, number, title, blocks, mastered: blocks.filter((s) => s === "mastered").length };
  });
  const all = towers.flatMap((t) => t.blocks);
  const counts = ORDER.map((status) => ({ status, name: STATUS_NAME[status], count: all.filter((s) => s === status).length }));
  // Mastered is always there, also at 0: it is what the page is about.
  return { towers, counts: counts.filter((c) => c.count > 0 || c.status === "mastered"), rows: Math.max(1, ...towers.map((t) => t.blocks.length)) };
}

export type Begun = { id: string; title: string; status: SkillStatus; record: SkillRecord };
/** What asks for the child first. */
const FIRST: readonly SkillStatus[] = ["ready-again", "not-yet", "learning", "proved-once", "mastered"];
/** More than this, and the Mastered ones get a list of their own. */
export const CARDS = 6;

/** The skills a child has begun: as cards, and as a list when there are many. */
export function begunOf(records: Records, today: Day): { cards: Begun[]; mastered: Begun[] } {
  const begun = Object.entries(records).flatMap(([id, record]): Begun[] => {
    const found = findSkill(id);
    const status = statusOf(record, today);
    return found && status !== "not-started" ? [{ id, title: found.skill.title, status, record }] : [];
  });
  const cards = begun.sort((a, b) => FIRST.indexOf(a.status) - FIRST.indexOf(b.status) || (b.record.followup?.finishedOn ?? "").localeCompare(a.record.followup?.finishedOn ?? ""));
  if (cards.length <= CARDS) return { cards, mastered: [] };
  return { cards: cards.filter((s) => s.status !== "mastered"), mastered: cards.filter((s) => s.status === "mastered") };
}
