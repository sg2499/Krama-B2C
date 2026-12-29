import { addDays, daysBetween, formatDay, type Day } from "../dates";
import { openState } from "../home";
import { didNotHelp, goesOn } from "../listening";
import { passedCheck, passedFollowUp } from "../path";
import { findSkill, questionById } from "../sample/course";
import { DELETED_FAMILIES, OTHER_FAMILIES, OTHER_FLAGS, OTHER_REPORTS, OWN_FAMILY, type Ask, type Family, type Talk } from "../sample/families";
import { CHILD, PARENT, SAMPLE_START } from "../sample/family";
import type { ChatLine, State } from "../talk";
import type { Question } from "../types";
import { standing, type Control, type Entry } from "./record";
import { trials, type Trial } from "./settings";

/**
 * Everything Krama Control shows, worked out once from two records: the
 * child's, which is only read here, and Krama's own. Each page takes its lists
 * and its counts from this one answer, so two pages can't disagree.
 */
export type { Ask, Family, Talk } from "../sample/families";

/** A message or a reply to look at. Whose it is stays out of sight on the page
 *  until a reason is written, so `family` is never shown before that. */
export type Words = {
  key: string;
  family: Family;
  /** Null for a message kept before messages had a day. */
  on: Day | null;
  /** What the child wrote, and what the Buddy answered. */
  wrote: string;
  said: string;
  /** The messages around it, shown once a reason is written. */
  talk: Talk;
  /** What Krama did about it, if anything. */
  done: Entry | undefined;
};
export type Worry = Words & { notes: Entry[] };
export type Dispute = { key: string; family: Family; on: Day; reason: string; given: string | null; questionId: string; question: Question | undefined; skill: string; alsoBy: number; done: Entry | undefined };
export type Waiting = { family: Family; ask: Ask };
export type Count = { label: string; done: number; of: number; who: string };

export type View = {
  today: Day;
  /** False when this browser holds a child's record that can't be read. */
  childReadable: boolean;
  /** Skipping ahead moves only the child whose screens are in this browser. */
  movedOn: boolean;
  families: Family[];
  deleted: typeof DELETED_FAMILIES;
  worries: Worry[];
  replies: Words[];
  disputes: Dispute[];
  waiting: Waiting[];
  /** Changes being tried on the test families, not yet used or stopped. */
  trials: Trial[];
  /** Messages written to the Buddy today on this browser's screens. */
  wroteToday: number;
  counts: Count[];
};

/** What the Buddy heard, by the reply it chose: that a child is being hurt or
 *  may hurt themselves; that they are hurt, on a day they said so; and that
 *  they can't tell anyone. Telling someone who didn't help counts too. */
export const WORRYING: readonly string[] = ["harm", "self-harm", "self-harm-now", "emergency", "emergency-after", "hurt-after", "cant-tell"];
const isWorrying = (text: string, key = "") => WORRYING.includes(key) || ((key === "told" || key === "first-a-person") && (didNotHelp(text) || goesOn(text)));
/** How many messages before and after are enough to understand one reply. */
const AROUND = 6;

/** A record of another shape is one that can't be read, like a torn one. */
function readable(raw: string | null | undefined): boolean {
  if (raw === null) return true;
  const isObject = (x: unknown) => typeof x === "object" && x !== null && !Array.isArray(x);
  const isList = (x: unknown) => x === undefined || (Array.isArray(x) && x.every(isObject));
  try {
    const kept = JSON.parse(raw ?? "") as Partial<State>;
    return isObject(kept) && isList(kept.chat) && isList(kept.reports) && (kept.records === undefined || (isObject(kept.records) && Object.values(kept.records).every(isObject)));
  } catch {
    return false;
  }
}

/** The one child whose screens are in this browser, from her own record. Until
 *  she has met Krama Home she has not begun, whatever the sample holds. */
function ownFamily(s: State): Family {
  const records = s.met ? Object.values(s.records) : [];
  const days = [...new Set(records.flatMap((r) => [...r.start, ...r.practise, ...r.apply, ...r.fix, ...(r.check?.answers ?? []), ...(r.followup?.answers ?? [])].map((a) => a.on)))].sort();
  const twice = records.filter((r) => r.followup?.finishedOn);
  return {
    id: OWN_FAMILY.id,
    child: CHILD.firstName,
    parent: PARENT.firstName,
    emailHint: PARENT.emailHint,
    mobileHint: PARENT.mobileHint,
    joinedOn: OWN_FAMILY.joinedOn,
    buddy: s.buddy,
    days,
    firstProvedOn: records.filter(passedCheck).map((r) => r.check!.finishedOn!).sort()[0] ?? null,
    again: { right: twice.filter(passedFollowUp).length, of: twice.length },
    checks: s.met ? Object.entries(s.records).flatMap(([skillId, r]) => (r.check?.finishedOn ? [{ skillId, right: passedCheck(r) }] : [])) : [],
  };
}

/** One key for each message, that no later run of the outline can reuse, and
 *  that says nothing about whose it is. */
const keyOf = (s: State, line: ChatLine) => `m-${s.run}-${line.id}`;
const plain = (lines: ChatLine[]): Talk => lines.map(({ from, text }) => ({ from, text }));

/** Oldest first: what has waited longest needs a person soonest. A message
 *  with no day is the oldest of all. */
const byAge = <T extends { on: Day | null }>(list: T[]): T[] => [...list].sort((a, b) => (a.on ?? "").localeCompare(b.on ?? ""));

export function look(childRaw: string | null | undefined, control: Control): View {
  const childReadable = readable(childRaw);
  const s = openState(childReadable ? childRaw : undefined);
  const own = ownFamily(s);
  const families = [own, ...OTHER_FAMILIES];
  const byId = (id: string) => families.find((f) => f.id === id)!;
  // Krama's day follows the child's, and never goes back before its own work.
  const childDay = addDays(SAMPLE_START, s.daysAhead);
  const last = control.entries.at(-1)?.on ?? childDay;
  const today = last > childDay ? last : childDay;

  // They come only from what was really typed in this browser and heard as
  // danger, and they stay when a parent turns the Buddy off.
  const worries = s.chat.flatMap((line, i): Worry[] => {
    const reply = s.chat[i + 1];
    if (line.from !== "child" || reply?.from !== "buddy" || !isWorrying(line.text, reply.key)) return [];
    const key = keyOf(s, line);
    return [{ key, family: own, on: line.on ?? null, wrote: line.text, said: reply.text, talk: plain(s.chat.slice(Math.max(0, i - AROUND))), done: standing(control, "read-worry", key), notes: control.entries.filter((e) => e.what === "note-worry" && e.about === key) }];
  });

  const ownFlags = s.chat.flatMap((line, i): Words[] => {
    if (line.from !== "buddy" || !line.flagged) return [];
    const key = keyOf(s, line);
    const wrote = s.chat[i - 1];
    return [{ key, family: own, on: line.on ?? null, wrote: wrote?.from === "child" ? wrote.text : "", said: line.text, talk: plain(s.chat.slice(Math.max(0, i - AROUND), i + 1 + AROUND)), done: standing(control, "judge-reply", key) }];
  });
  const otherFlags = OTHER_FLAGS.map(({ key, familyId, on, talk, at }): Words => ({ key, family: byId(familyId), on, wrote: talk[at - 1]!.text, said: talk[at]!.text, talk, done: standing(control, "judge-reply", key) }));

  const reports = [
    ...s.reports.map((r) => ({ ...r, key: `d-${s.run}-${r.questionId}`, family: own })),
    ...OTHER_REPORTS.map((r) => ({ ...r, family: byId(r.familyId), given: r.given as string | null })),
  ];
  const disputes = reports.map(({ key, family, on, reason, given, questionId }): Dispute => {
    const { question, skill } = findQuestion(questionId);
    return { key, family, on, reason, given, questionId, question, skill, alsoBy: reports.filter((r) => r.questionId === questionId).length - 1, done: standing(control, "settle-question", key) };
  });

  // An ask is answered by the matching act. Taken back, it waits again.
  const waiting = families.flatMap((family) => (family.ask && !standing(control, family.ask.kind === "code" ? "send-code" : `correct-${family.ask.kind}`, family.id) ? [{ family, ask: family.ask }] : []));

  return {
    today,
    childReadable,
    movedOn: today !== SAMPLE_START,
    families,
    deleted: DELETED_FAMILIES,
    worries: byAge(worries),
    replies: byAge([...ownFlags, ...otherFlags]),
    disputes: byAge(disputes),
    waiting: [...waiting].sort((a, b) => a.ask.on.localeCompare(b.ask.on)),
    trials: trials(control),
    wroteToday: s.chat.filter((line) => line.from === "child" && line.on === childDay).length,
    counts: count(families, today),
  };
}

function findQuestion(id: string): { question: Question | undefined; skill: string } {
  for (const skillId of ["equivalent-fractions", "perimeter-and-area"]) {
    const skill = findSkill(skillId)!.skill;
    const question = questionById(skill, id);
    if (question) return { question, skill: skill.title };
  }
  return { question: undefined, skill: "" };
}

/** Six plain counts, always as so many of so many. */
function count(families: Family[], today: Day): Count[] {
  const begun = families.filter((f) => f.days.length > 0);
  const since = (f: Family) => daysBetween(f.days[0]!, today);
  const twoWeeks = families.filter((f) => daysBetween(f.joinedOn, today) >= 14);
  const fourWeeks = begun.filter((f) => since(f) >= 28);
  const inWeekFour = (f: Family) => f.days.some((d) => daysBetween(f.days[0]!, d) >= 21 && daysBetween(f.days[0]!, d) < 28);
  const total = (pick: (f: Family) => number) => families.reduce((sum, f) => sum + pick(f), 0);
  return [
    { label: "Have Begun", done: begun.length, of: families.length, who: "children" },
    { label: "Practised in the Last 7 Days", done: begun.filter((f) => daysBetween(f.days.at(-1)!, today) < 7).length, of: begun.length, who: "children who have begun" },
    { label: "Proved a First Skill Within 14 Days of Joining", done: twoWeeks.filter((f) => f.firstProvedOn !== null && daysBetween(f.joinedOn, f.firstProvedOn) <= 14).length, of: twoWeeks.length, who: "children who joined 14 days ago or more" },
    { label: "Still Practising in Week 4", done: fourWeeks.filter(inWeekFour).length, of: fourWeeks.length, who: "children who began 4 weeks ago or more" },
    { label: "Skills Still Right a Week Later", done: total((f) => f.again.right), of: total((f) => f.again.of), who: "skills checked again" },
    { label: "Parents Who Said Yes to the Buddy", done: families.filter((f) => f.buddy === "on").length, of: families.length, who: "families" },
  ];
}

// ----------------------------------------------------------- what needs a person
export type Need = { kind: "worry" | "reply" | "dispute" | "waiting" | "trial"; key: string; on: Day | null; title: string; line: string; href: string };

export const ASK_WORDS: Record<Ask["kind"], string> = {
  code: "needs a new-password code",
  email: "needs the email corrected",
  mobile: "needs the mobile number corrected",
};

/** Most urgent first, and within each kind the one that has waited longest. */
export function needs(v: View): Need[] {
  return [
    ...v.worries.filter((w) => !w.done).map((w): Need => ({ kind: "worry", key: w.key, on: w.on, title: "A Child May Be in Danger", line: "Read what the child wrote, now.", href: `/control/review/worrying#${w.key}` })),
    ...v.replies.filter((r) => !r.done).map((r): Need => ({ kind: "reply", key: r.key, on: r.on, title: "Flagged Buddy Reply", line: `“${hideNames(r.said, r.family)}”`, href: `/control/review/replies#${r.key}` })),
    ...v.disputes.filter((d) => !d.done).map((d): Need => ({ kind: "dispute", key: d.key, on: d.on, title: "Disputed Question", line: `${d.skill}: “${d.reason}”`, href: `/control/review/questions#${d.key}` })),
    ...v.waiting.map((w): Need => ({ kind: "waiting", key: w.family.id, on: w.ask.on, title: "A Family Is Waiting", line: `${w.family.child}’s parent, ${w.family.parent}, ${ASK_WORDS[w.ask.kind]}.`, href: `/control/families/${w.family.id}` })),
    ...v.trials.map(({ setting, href, entry }): Need => ({ kind: "trial", key: setting.id, on: entry.on, title: "A Change Is Being Tried", line: `${setting.name}: ${entry.before} to ${entry.after}.`, href })),
  ];
}

// ------------------------------------------------------------------ hidden names
export const HIDDEN = "[name hidden]";

/** Takes the child's and the parent's names out of words shown before a reason
 *  is written. The Buddy says the child's name in some replies, and a child
 *  may write it. It can only hide names Krama knows. */
export function hideNames(text: string, family: Pick<Family, "child" | "parent">): string {
  const names = [family.child, family.parent].map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  return text.replace(new RegExp(`(?<![\\p{L}\\p{M}])(?:${names})(?![\\p{L}\\p{M}])`, "giu"), HIDDEN);
}

/** "today", "yesterday", "3 days ago". */
export function ago(day: Day | null, today: Day): string {
  if (!day) return "day not known";
  const days = daysBetween(day, today);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
}
export const dayAndAge = (day: Day | null, today: Day): string => (day ? `${formatDay(day)}, ${ago(day, today)}` : "Day not known");

/** Finds a family by the parent's or the child's name, as it is typed. */
export function findFamilies(families: Family[], typed: string): Family[] {
  const words = typed.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return families.filter((f) => words.every((w) => [f.child, f.parent].some((n) => n.toLowerCase().startsWith(w))));
}
