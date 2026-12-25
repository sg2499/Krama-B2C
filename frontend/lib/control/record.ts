import type { Day } from "../dates";
import { SWITCH, buddyIn, lastStanding, parseLines, type Line } from "../forEveryone";
import type { BuddyChoice } from "../types";

export const REPLY_RIGHT = "The Reply Was Right";
export const REPLY_WORDS = "The Words Need Changing";
export const QUESTION_RIGHT = "The Question Is Right";
export const QUESTION_BACK = "Sent Back to the Academic Reviewer";
export type ReplyVerdict = typeof REPLY_RIGHT | typeof REPLY_WORDS;
export type QuestionVerdict = typeof QUESTION_RIGHT | typeof QUESTION_BACK;
export type Contact = "email" | "mobile";

export type What = "read-worry" | "note-worry" | "judge-reply" | "settle-question" | "open-words" | "send-code" | "correct-email" | "correct-mobile" | "switch-buddy" | "try-change" | "use-change" | "undo";

/** One thing Krama did. Entries are only ever added, so nothing done here can
 *  be taken out of Change History, an undone change included. */
export type Entry = Line & { what: What };
/** Everything else about Krama's side is worked out from this one list. */
export type Control = { entries: Entry[] };

export const freshControl = (): Control => ({ entries: [] });

/** Null when the record can't be read, so the page can say that it can't
 *  instead of showing an empty history. */
export function parseControl(raw: string | null): Control | null {
  const entries = parseLines(raw);
  return entries ? { entries: entries as Entry[] } : null;
}

// ---------------------------------------------------------- reading the list
const undone = (c: Control) => new Set(c.entries.flatMap((e) => (e.undoes === undefined ? [] : [e.undoes])));

/** The last time this was done to this thing, unless it was undone. */
export const standing = (c: Control, what: What, about: string): Entry | undefined => lastStanding(c.entries, what, about);

/** The Buddy for everyone, and the line that made it so. */
export const buddySwitch = (c: Control): { choice: BuddyChoice; entry: Entry | undefined } => ({ choice: buddyIn(c.entries), entry: standing(c, SWITCH.what, SWITCH.about) });

/** What can be taken back. A code that has been sent can't be, words that have
 *  been read can't be, and neither can the note that Krama has read them. The
 *  Buddy's switch is turned back with a reason of its own, never by Undo. */
const TAKEN_BACK: readonly What[] = ["judge-reply", "settle-question", "correct-email", "correct-mobile"];
export const canUndo = (c: Control, e: Entry): boolean => (isStep(e) ? lastStep(c, e.about)?.id === e.id : TAKEN_BACK.includes(e.what) && standing(c, e.what, e.about)?.id === e.id);
export const wasUndone = (c: Control, e: Entry): boolean => undone(c).has(e.id);

// ----------------------------------------------------------- adding to the list
type New = Pick<Entry, "what" | "about" | "before" | "after" | "reason" | "undoes">;
const add = (c: Control, today: Day, e: New): Control => ({ entries: [...c.entries, { id: (c.entries.at(-1)?.id ?? 0) + 1, on: today, who: "Krama Admin", ...e, reason: e.reason.trim() }] });

/** In a second tab this may have been decided already. The first decision
 *  stands until someone undoes it. */
const once = (c: Control, what: What, about: string, next: () => Control): Control => (standing(c, what, about) ? c : next());

export const readWorry = (c: Control, about: string, note: string, today: Day): Control =>
  hasReason(note) ? once(c, "read-worry", about, () => add(c, today, { what: "read-worry", about, before: "Not Read", after: "Read", reason: note })) : c;
export const noteWorry = (c: Control, about: string, note: string, today: Day): Control =>
  hasReason(note) && standing(c, "read-worry", about) ? add(c, today, { what: "note-worry", about, before: "", after: "", reason: note }) : c;
export const judgeReply = (c: Control, about: string, verdict: ReplyVerdict, note: string, today: Day): Control =>
  verdict === REPLY_RIGHT || hasReason(note) ? once(c, "judge-reply", about, () => add(c, today, { what: "judge-reply", about, before: "Waiting", after: verdict, reason: note })) : c;
export const settleQuestion = (c: Control, about: string, verdict: QuestionVerdict, note: string, today: Day): Control =>
  verdict === QUESTION_RIGHT || hasReason(note) ? once(c, "settle-question", about, () => add(c, today, { what: "settle-question", about, before: "Waiting", after: verdict, reason: note })) : c;
export const openWords = (c: Control, about: string, shown: string, reason: string, today: Day): Control =>
  hasReason(reason) ? add(c, today, { what: "open-words", about, before: "Name Hidden", after: shown, reason }) : c;
export const sendCode = (c: Control, familyId: string, to: string, reason: string, today: Day): Control =>
  hasReason(reason) ? add(c, today, { what: "send-code", about: familyId, before: "", after: `Code Sent to ${to}`, reason }) : c;
/** Only the part-hidden form of either address is kept, here as everywhere. */
export const correctContact = (c: Control, familyId: string, which: Contact, from: string, to: string, reason: string, today: Day): Control =>
  hasReason(reason) ? once(c, `correct-${which}`, familyId, () => add(c, today, { what: `correct-${which}`, about: familyId, before: from, after: to, reason })) : c;

/** Off for every child at once, or on again. It works the moment it is written:
 *  it is for emergencies. No parent's answer is touched. */
export const switchBuddy = (c: Control, choice: BuddyChoice, reason: string, today: Day): Control =>
  hasReason(reason) && buddyIn(c.entries) !== choice ? add(c, today, { what: SWITCH.what, about: SWITCH.about, before: SWITCH[buddyIn(c.entries)], after: SWITCH[choice], reason }) : c;

/** Start Control Over forgets what was decided here, never that the Buddy is
 *  off. With a record that can't be read nobody knows, so it stays off. */
export function startAgain(c: Control | null, today: Day): Control {
  if (!c) return add(freshControl(), today, { what: SWITCH.what, about: SWITCH.about, before: "Not Known", after: SWITCH.off, reason: "Krama’s record could not be read, so the Buddy was left off." });
  const { choice, entry } = buddySwitch(c);
  return choice === "off" && entry ? { entries: [{ ...entry, id: 1 }] } : freshControl();
}

// ------------------------------------------------------------------ settings
/** One thing Krama can change for everyone. It is picked from a list, never
 *  typed, so it can't be set to something no screen understands. */
export type Setting = {
  id: string;
  name: string;
  /** What it decides, in one or two sentences. */
  line: string;
  options: readonly string[];
  /** What a child's screens use today, until it is changed here. */
  start: string;
  /** What else says the old value, and has to change with it. */
  also?: readonly string[];
  /** Why this one can't be chosen now, if it can't. */
  refuse?: (option: string) => string | null;
};

const isStep = (e: Entry) => e.what === "try-change" || e.what === "use-change";
/** The last step of this setting that was not undone. Only that one can be
 *  undone, so each Undo goes exactly one step back. */
function lastStep(c: Control, about: string): Entry | undefined {
  const gone = new Set(c.entries.flatMap((e) => (e.undoes === undefined ? [] : [e.undoes])));
  return c.entries.findLast((e) => isStep(e) && e.about === about && !gone.has(e.id));
}
/** What every family has now. */
export function forEveryone(c: Control, s: Setting): string {
  const kept = standing(c, "use-change", s.id)?.after;
  return kept !== undefined && s.options.includes(kept) ? kept : s.start;
}
/** The change being tried on the test families, if there is one. */
export function trialOf(c: Control, s: Setting): Entry | undefined {
  const last = lastStep(c, s.id);
  // A choice that is no longer on the list can't be used, so it isn't on trial.
  return last?.what === "try-change" && s.options.includes(last.after) ? last : undefined;
}
const mayBe = (s: Setting, option: string) => s.options.includes(option) && !s.refuse?.(option);

/** First on Krama's own test families. One change at a time for each setting. */
export const tryChange = (c: Control, s: Setting, to: string, reason: string, today: Day): Control =>
  hasReason(reason) && mayBe(s, to) && to !== forEveryone(c, s) && !trialOf(c, s) ? add(c, today, { what: "try-change", about: s.id, before: forEveryone(c, s), after: to, reason }) : c;
/** Then for everyone: only the very change that was tried, and still is. */
export function applyChange(c: Control, s: Setting, trial: number, reason: string, today: Day): Control {
  const e = trialOf(c, s);
  return e && e.id === trial && hasReason(reason) && mayBe(s, e.after) ? add(c, today, { what: "use-change", about: s.id, before: forEveryone(c, s), after: e.after, reason }) : c;
}

/** Puts a change back in one step, and says so in the same list. */
export function undo(c: Control, id: number, today: Day): Control {
  const e = c.entries.find((x) => x.id === id);
  return e && canUndo(c, e) ? add(c, today, { what: "undo", about: e.about, before: e.after, after: e.before, reason: "", undoes: id }) : c;
}

// ---------------------------------------------------------------- a reason
export const REASON_LENGTH = 300;
export const hasReason = (typed: string): boolean => (typed.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 8;

// ----------------------------------------------------- part-hidden addresses
export function hideEmail(email: string): string {
  const [name = "", domain = ""] = email.trim().toLowerCase().split("@");
  return `${name.slice(0, 1)}•••••@${domain}`;
}
export const hideMobile = (tenDigits: string): string => `••••• ••${tenDigits.slice(-3)}`;
