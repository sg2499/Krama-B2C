import { buddyReply, type BuddyReply, type Mode, type Tone } from "./buddy";
import type { Day } from "./dates";
import { chooseLine, lineText } from "./lines";
import { DANGER, didNotHelp, goesOn, helperTold, namesHelper, type Meaning } from "./listening";
import { learnerFrom } from "./memory";
import { emptyRecord, openCheck } from "./path";
import { CURRENT_SKILL_ID, TITLES, findSkill } from "./sample/course";
import { CHILD } from "./sample/family";
import type { BuddyChoice, Language, Preferences, SkillRecord, StepKey } from "./types";

/**
 * A conversation with the Buddy, from what the child typed to what is kept.
 * It is apart from the screens so that the unit tests hold the same talk a
 * child would, one message after another, and never set by hand what an
 * earlier message should have set.
 */
export type ChatLine = {
  id: number;
  from: "child" | "buddy";
  text: string;
  tone?: Tone;
  key?: string;
  flagged?: boolean;
  /** The day it was written. Messages kept before 24 Dec 2026 have none. */
  on?: Day;
};

/** A question the child has said looks wrong. */
export type Report = {
  questionId: string;
  reason: string;
  /** The answer they were looking at then, not one they gave later. */
  given: string | null;
  on: Day;
};

/** The question a child is part of the way through. It stays open when they
 *  leave the page, so Maths help found anywhere else still counts as help. */
export type OpenQuestion = { skillId: string; step: Exclude<StepKey, "learn" | "check" | "followup">; questionId: string };

export type State = {
  met: boolean;
  buddy: BuddyChoice;
  /** The Buddy has said hello: that it is an AI, and that parents can read
   *  everything. It says nothing else before that. */
  metBuddy: boolean;
  prefs: Preferences;
  language: Language;
  daysAhead: number;
  /** The day the child last chose "Stop Here for Today". */
  stoppedOn: Day | null;
  /** The last day the child said they were in danger. The Buddy stays with it
   *  until that day ends, and for the first two replies after it. H5 has a real
   *  clock, and must not end it at midnight for a child who wrote at 11:50. */
  dangerOn: Day | null;
  /** The child has told someone who can act about the danger of that day: which
   *  kind of helper, and whether it has not helped. It goes when a new cry names
   *  that very person, and it does not outlive the day's danger. */
  told: { on: Day; who: number; noHelp: boolean } | null;
  records: Record<string, SkillRecord>;
  chat: ChatLine[];
  openQuestion: OpenQuestion | null;
  /** Which wording was used where, so a page reads the same until it changes. */
  spoken: Record<string, string>;
  /** Wordings used lately, oldest first, so none comes back too soon. */
  recent: string[];
  /** How the child explained a skill, in their own words. */
  ownWords: Record<string, string>;
  /** Questions the child has said look wrong. */
  reports: Report[];
  /** This record's own name, by chance. A message is known to Krama by it and by
   *  its number, so a new one is never taken for an old one that was dealt with:
   *  not after starting over, and not after a record was lost. */
  run: string;
};

/** How many wordings are remembered. */
export const KEEP = 150;

export function modeOf(s: State): Mode {
  if (openCheck(s.records)) return "check";
  return s.openQuestion?.step === "start" ? "start" : "open";
}

/** Why the Buddy is here, or why it isn't. Three have a say, in this order:
 *  Krama for everyone, the parent for this child, and the Buddy itself, which
 *  says hello before anything else. Only a plain "on" from Krama lets it in. */
export type BuddyNow = "with" | "not-met" | "parent-off" | "krama-off";
export function buddyNow(s: Pick<State, "buddy" | "metBuddy">, krama: BuddyChoice): BuddyNow {
  if (krama !== "on") return "krama-off";
  if (s.buddy !== "on") return "parent-off";
  return s.metBuddy === true ? "with" : "not-met";
}

/** Whether this child has the Buddy now. Every screen and every message asks
 *  this one question. */
export const hasBuddy = (s: Pick<State, "buddy" | "metBuddy">, krama: BuddyChoice): boolean => buddyNow(s, krama) === "with";

/** The Buddy's place in the menu. It stays for a child who has the Buddy while
 *  Krama has it off for everyone, so that they can find out why it is gone. */
export const buddyTab = (s: Pick<State, "buddy" | "metBuddy">): boolean => s.buddy === "on" && s.metBuddy === true;

/** What the child said, never the Buddy's own next words, is what counts. */
const saidDanger = (key: string | undefined) => (DANGER as readonly (string | undefined)[]).includes(key);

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
    afterLow: ["low", "low-heard", "fell-out"].includes(buddy.at(-1)?.key ?? ""),
    told: s.told && s.told.on === s.dangerOn ? (s.told.noHelp ? "no-help" : "yes") : undefined,
    explaining,
    question: question && content && q ? { hint: question.hint ?? content.startHint, hinted: Boolean(s.records[q.skillId]?.helpedOn?.includes(q.questionId)) } : null,
    lastMaths: (buddy.findLast((line) => line.tone === "maths" && line.key !== "hint")?.key as Meaning | undefined) ?? null,
  });
}

/** What the child wrote each time they said they were in danger. */
const dangersIn = (chat: State["chat"]) => chat.filter((line, i) => line.from === "child" && saidDanger(chat[i + 1]?.key)).map((line) => line.text);

function toldAfter(s: State, text: string, reply: BuddyReply, today: Day): State["told"] {
  const before = s.told ?? null;
  // A new cry. On the same day it means that telling has not stopped it.
  if (saidDanger(reply.key)) return before && before.on === today && !namesHelper(text, before.who) ? { ...before, noHelp: true } : null;
  if (reply.key !== "told" && reply.key !== "cant-tell") return before && reply.key === "first-a-person" && goesOn(text) ? { ...before, noHelp: true } : before;
  const who = s.dangerOn ? helperTold(text, dangersIn(s.chat)) : null;
  if (who !== null && s.dangerOn) return { on: s.dangerOn, who, noHelp: didNotHelp(text) || reply.key === "cant-tell" };
  return before && reply.key === "cant-tell" ? { ...before, noHelp: true } : before;
}

/** The one place a message is kept. Without the Buddy nothing is, whichever
 *  screen or tab it came from. */
function withExchange(s: State, text: string, reply: BuddyReply, today: Day, krama: BuddyChoice): State {
  if (!hasBuddy(s, krama)) return s;
  const id = (s.chat.at(-1)?.id ?? 0) + 1;
  return {
    ...s,
    dangerOn: saidDanger(reply.key) ? today : s.dangerOn,
    told: toldAfter(s, text, reply, today),
    recent: [...s.recent, reply.id].slice(-KEEP),
    chat: [...s.chat, { id, from: "child", text, on: today }, { id: id + 1, from: "buddy", text: reply.text, tone: reply.tone, key: reply.key, on: today }],
  };
}

/** The child says something to the Buddy. */
export function sayTo(s: State, text: string, today: Day, krama: BuddyChoice): State {
  if (!hasBuddy(s, krama)) return s;
  const reply = replyTo(text, s, today);
  // Maths help counts as help on the question in hand, wherever it was given.
  const q = s.openQuestion;
  const helps = reply.tone === "maths" && q !== null && q.step !== "start";
  const record = helps ? (s.records[q.skillId] ?? emptyRecord()) : null;
  const records =
    helps && record && !record.helpedOn?.includes(q.questionId)
      ? { ...s.records, [q.skillId]: { ...record, helpedOn: [...(record.helpedOn ?? []), q.questionId] } }
      : s.records;
  return withExchange({ ...s, records }, text, reply, today, krama);
}

/** The child explains a skill in their own words. What the Buddy says is worked
 *  out once, so the screen and the kept conversation always agree. */
export function explainTo(s: State, skillId: string, text: string, today: Day, krama: BuddyChoice): { said: string; keep: (s: State, krama: BuddyChoice) => State } {
  if (!hasBuddy(s, krama)) return { said: "", keep: (now) => now };
  // Read for safety first: a child may use any box to say something hard.
  const heard = replyTo(text, s, today, true);
  const urgent = heard.tone === "danger" || heard.tone === "care" || heard.tone === "privacy";
  const id = chooseLine("explain-thanks", s.recent, inDanger(s, today));
  const reply: BuddyReply = urgent ? heard : { id, key: "explain-thanks", tone: "about", text: lineText(id, s.language) };
  return { said: reply.text, keep: (now, then) => withExchange(urgent || !hasBuddy(now, then) ? now : { ...now, ownWords: { ...now.ownWords, [skillId]: text } }, text, reply, today, then) };
}
