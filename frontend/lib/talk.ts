import { buddyReply, type BuddyReply, type Mode, type Tone } from "./buddy";
import type { Day } from "./dates";
import { chooseLine, lineText } from "./lines";
import type { Meaning } from "./listening";
import { learnerFrom } from "./memory";
import { emptyRecord, openCheck } from "./path";
import { CURRENT_SKILL_ID, TITLES, findSkill } from "./sample/course";
import { CHILD } from "./sample/family";
import type { Language, Preferences, SkillRecord, StepKey } from "./types";

/**
 * A conversation with the Buddy, from what the child typed to what is kept.
 * It is apart from the screens so that the unit tests hold the same talk a
 * child would, one message after another, and never set by hand what an
 * earlier message should have set.
 */
export type ChatLine = { id: number; from: "child" | "buddy"; text: string; tone?: Tone; key?: string; flagged?: boolean };

/** The question a child is part of the way through. It stays open when they
 *  leave the page, so Maths help found anywhere else still counts as help. */
export type OpenQuestion = { skillId: string; step: Exclude<StepKey, "learn" | "check" | "followup">; questionId: string };

export type State = {
  met: boolean;
  prefs: Preferences;
  language: Language;
  daysAhead: number;
  /** The day the child last chose "Stop Here for Today". */
  stoppedOn: Day | null;
  /** The last day the child said they were in danger. The Buddy stays with it
   *  until that day ends, and for the first two replies after it. H5 has a real
   *  clock, and must not end it at midnight for a child who wrote at 11:50. */
  dangerOn: Day | null;
  records: Record<string, SkillRecord>;
  chat: ChatLine[];
  openQuestion: OpenQuestion | null;
  /** Which wording was used where, so a page reads the same until it changes. */
  spoken: Record<string, string>;
  /** Wordings used lately, oldest first, so none comes back too soon. */
  recent: string[];
  /** How the child explained a skill, in their own words. */
  ownWords: Record<string, string>;
};

/** How many wordings are remembered. */
export const KEEP = 150;

export function modeOf(s: State): Mode {
  if (openCheck(s.records)) return "check";
  return s.openQuestion?.step === "start" ? "start" : "open";
}

/** What the child said, never the Buddy's own next words, is what counts. */
const saidDanger = (key: string | undefined) => key === "harm" || key === "self-harm";

/** Whether a child has said today that they are in danger. */
export function inDanger(s: Pick<State, "dangerOn">, today: Day): boolean {
  return s.dangerOn === today;
}

function replyTo(text: string, s: State, today: Day, explaining = false): BuddyReply {
  const buddy = s.chat.filter((line) => line.from === "buddy");
  const q = s.openQuestion;
  const content = q ? findSkill(q.skillId)?.skill.content : undefined;
  const question = q && content ? content.questions.find((x) => x.id === q.questionId) : undefined;
  return buddyReply(text, {
    language: s.language,
    mode: modeOf(s),
    name: CHILD.firstName,
    learner: learnerFrom({ records: s.records, titles: TITLES, currentId: CURRENT_SKILL_ID, today, prefs: s.prefs }),
    recent: s.recent,
    afterDanger: buddy.slice(-2).some((line) => saidDanger(line.key)),
    dangerToday: inDanger(s, today),
    explaining,
    question: question && content && q ? { hint: question.hint ?? content.startHint, hinted: Boolean(s.records[q.skillId]?.helpedOn?.includes(q.questionId)) } : null,
    lastMaths: (buddy.findLast((line) => line.tone === "maths" && line.key !== "hint")?.key as Meaning | undefined) ?? null,
  });
}

function withExchange(s: State, text: string, reply: BuddyReply, today: Day): State {
  const id = (s.chat.at(-1)?.id ?? 0) + 1;
  return {
    ...s,
    dangerOn: saidDanger(reply.key) ? today : s.dangerOn,
    recent: [...s.recent, reply.id].slice(-KEEP),
    chat: [...s.chat, { id, from: "child", text }, { id: id + 1, from: "buddy", text: reply.text, tone: reply.tone, key: reply.key }],
  };
}

/** The child says something to the Buddy. */
export function sayTo(s: State, text: string, today: Day): State {
  const reply = replyTo(text, s, today);
  // Maths help counts as help on the question in hand, wherever it was given.
  const q = s.openQuestion;
  const helps = reply.tone === "maths" && q !== null && q.step !== "start";
  const record = helps ? (s.records[q.skillId] ?? emptyRecord()) : null;
  const records =
    helps && record && !record.helpedOn?.includes(q.questionId)
      ? { ...s.records, [q.skillId]: { ...record, helpedOn: [...(record.helpedOn ?? []), q.questionId] } }
      : s.records;
  return withExchange({ ...s, records }, text, reply, today);
}

/** The child explains a skill in their own words. What the Buddy says is worked
 *  out once, so the screen and the kept conversation always agree. */
export function explainTo(s: State, skillId: string, text: string, today: Day): { said: string; keep: (s: State) => State } {
  // Read for safety first: a child may use any box to say something hard.
  const heard = replyTo(text, s, today, true);
  const urgent = heard.tone === "danger" || heard.tone === "care" || heard.tone === "privacy";
  const id = chooseLine("explain-thanks", s.recent, inDanger(s, today));
  const reply: BuddyReply = urgent ? heard : { id, key: "explain-thanks", tone: "about", text: lineText(id, s.language) };
  return { said: reply.text, keep: (now) => withExchange(urgent ? now : { ...now, ownWords: { ...now.ownWords, [skillId]: text } }, text, reply, today) };
}
