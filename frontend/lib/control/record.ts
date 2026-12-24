import type { Day } from "../dates";

/** Where Krama keeps its own record in this browser. It is never the child's:
 *  Control reads that one and never writes it. */
export const CONTROL_KEY = "krama-control-outline-1";

export const REPLY_RIGHT = "The Reply Was Right";
export const REPLY_WORDS = "The Words Need Changing";
export const QUESTION_RIGHT = "The Question Is Right";
export const QUESTION_BACK = "Sent Back to the Academic Reviewer";
export type ReplyVerdict = typeof REPLY_RIGHT | typeof REPLY_WORDS;
export type QuestionVerdict = typeof QUESTION_RIGHT | typeof QUESTION_BACK;
export type Contact = "email" | "mobile";

export type What = "read-worry" | "note-worry" | "judge-reply" | "settle-question" | "open-words" | "send-code" | "correct-email" | "correct-mobile" | "undo";

/** One thing Krama did. Entries are only ever added, so nothing done here can
 *  be taken out of Change History, an undone change included. */
export type Entry = {
  id: number;
  on: Day;
  /** A role, never a person's name. */
  who: "Krama Admin";
  what: What;
  /** The message, question or family it was done to. */
  about: string;
  before: string;
  after: string;
  reason: string;
  undoes?: number;
};
/** Everything else about Krama's side is worked out from this one list. */
export type Control = { entries: Entry[] };

export const freshControl = (): Control => ({ entries: [] });

const isEntry = (e: unknown): e is Entry => {
  const x = e as Entry | null;
  return typeof x === "object" && x !== null && typeof x.id === "number" && [x.on, x.what, x.about, x.before, x.after, x.reason].every((v) => typeof v === "string");
};

/** Null when the record can't be read, so the page can say that it can't
 *  instead of showing an empty history. */
export function parseControl(raw: string | null): Control | null {
  if (raw === null) return freshControl();
  try {
    const kept = JSON.parse(raw) as Partial<Control> | null;
    return Array.isArray(kept?.entries) && kept.entries.every(isEntry) ? { entries: kept.entries } : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------- reading the list
const undone = (c: Control) => new Set(c.entries.flatMap((e) => (e.undoes === undefined ? [] : [e.undoes])));

/** The last time this was done to this thing, unless it was undone. */
export function standing(c: Control, what: What, about: string): Entry | undefined {
  const gone = undone(c);
  return c.entries.findLast((e) => e.what === what && e.about === about && !gone.has(e.id));
}

/** What can be taken back. A code that has been sent can't be, words that have
 *  been read can't be, and neither can the note that Krama has read them. */
const TAKEN_BACK: readonly What[] = ["judge-reply", "settle-question", "correct-email", "correct-mobile"];
export const canUndo = (c: Control, e: Entry): boolean => TAKEN_BACK.includes(e.what) && standing(c, e.what, e.about)?.id === e.id;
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
