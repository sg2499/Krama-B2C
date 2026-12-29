import { addDays, type Day } from "../dates";
import type { BuddyChoice } from "../types";
import { SAMPLE_START } from "./family";

/**
 * The other families Krama Control shows. Every one is invented, and none has
 * a worrying message: those come only from what is typed in this browser.
 * Their days stand still. Only the child whose screens are in this browser
 * moves on.
 */
export type Ask = { kind: "code" | "email" | "mobile"; on: Day };
export type Family = {
  id: string;
  child: string;
  parent: string;
  emailHint: string;
  mobileHint: string;
  joinedOn: Day;
  /** The parent's own answer. Krama sees it and can't change it. */
  buddy: BuddyChoice;
  /** The days on which the child did some work. None: not begun. */
  days: Day[];
  /** The day of the first check passed alone. */
  firstProvedOn: Day | null;
  /** Skills checked again a week later, and how many were still right. */
  again: { right: number; of: number };
  /** Each skill's first Check Alone: which skill, and whether both were right. */
  checks: { skillId: string; right: boolean }[];
  ask?: Ask;
  deleteAskedOn?: Day;
};

const on = (days: number): Day => addDays(SAMPLE_START, days);

// Skills of Chapter 2 and one of Chapter 11, by the ids the course file gives them.
const [PARTS, NOTATION, UNIT, SETS, WHOLE, EQUAL, AREA] = ["c2-s1", "c2-s2", "c2-s3", "c2-s4", "c2-s5", "equivalent-fractions", "perimeter-and-area"] as const;

function family(id: string, child: string, parent: string, email: string, mobile: string, joined: number, days: number[], more: { proved?: number; again?: [number, number]; buddy?: BuddyChoice; right?: string[]; missed?: string[]; ask?: [Ask["kind"], number]; deleting?: number } = {}): Family {
  return {
    id,
    child,
    parent,
    emailHint: `${email}•••••@example.com`,
    mobileHint: `••••• ••${mobile}`,
    joinedOn: on(joined),
    buddy: more.buddy ?? "on",
    days: days.map(on),
    firstProvedOn: more.proved === undefined ? null : on(more.proved),
    again: { right: more.again?.[0] ?? 0, of: more.again?.[1] ?? 0 },
    checks: [...(more.right ?? []).map((skillId) => ({ skillId, right: true })), ...(more.missed ?? []).map((skillId) => ({ skillId, right: false }))],
    ...(more.ask ? { ask: { kind: more.ask[0], on: on(more.ask[1]) } } : {}),
    ...(more.deleting === undefined ? {} : { deleteAskedOn: on(more.deleting) }),
  };
}

/** The family whose screens are in this browser: its id, and the day it joined. */
export const OWN_FAMILY = { id: "f01", joinedOn: on(-21) } as const;

export const OTHER_FAMILIES: readonly Family[] = [
  family("f02", "Kabir", "Farah", "f", "417", -44, [-43, -41, -40, -36, -34, -29, -27, -22, -20, -15, -8, -6, -2], { proved: -34, again: [3, 4], right: [PARTS, NOTATION, UNIT, AREA], missed: [EQUAL] }),
  family("f03", "Tara", "Sunil", "s", "902", -41, [-41, -39, -37, -33, -30, -26, -19, -16, -12, -9, -5, -1], { proved: -30, again: [3, 3], right: [PARTS, NOTATION, AREA], missed: [WHOLE] }),
  family("f04", "Ishaan", "Leela", "l", "356", -38, [-37, -35, -32, -28, -24, -17], { proved: -24, again: [0, 1], deleting: -2, right: [PARTS], missed: [NOTATION] }),
  family("f05", "Zoya", "Imran", "i", "781", -36, [-35, -34, -30, -27, -23, -21, -14, -13, -7, -4, -3], { proved: -23, again: [2, 2], right: [PARTS, EQUAL, AREA], missed: [SETS] }),
  family("f06", "Dev", "Gita", "g", "064", -33, [-33, -31, -26], { buddy: "off", missed: [PARTS] }),
  family("f07", "Riya", "Rohit", "r", "539", -30, [-29, -28, -25, -20, -17, -11, -6, -3, 0], { proved: -20, again: [1, 2], right: [PARTS, UNIT], missed: [EQUAL] }),
  family("f08", "Meher", "Nandini", "n", "228", -26, [-25, -22, -18, -15, -10, -8], { proved: -15, again: [1, 1], right: [PARTS], missed: [SETS], ask: ["email", -1] }),
  family("f09", "Nikhil", "Jaspreet", "j", "873", -19, [-18, -16, -12, -9, -5, -2], { proved: -9, again: [1, 1], right: [NOTATION], missed: [EQUAL] }),
  family("f10", "Sana", "Anil", "a", "145", -17, [-17, -14, -11], { ask: ["code", -3] }),
  // The same first name twice, as will happen: the parent tells them apart.
  family("f11", "Kabir", "Rehana", "r", "690", -13, [-12, -10, -6, -4, -1], { proved: -4, right: [PARTS], missed: [SETS, EQUAL] }),
  family("f12", "Pooja", "Thomas", "t", "312", -9, [-8, -7, -3], { buddy: "off" }),
  family("f13", "Vihaan", "Kavita", "k", "457", -5, [-4, -2]),
  family("f14", "Mira", "Deepa", "d", "806", -1, []),
];

/** Families that asked to be deleted, and were. No name is left to show. */
export const DELETED_FAMILIES: readonly { askedOn: Day; doneOn: Day }[] = [{ askedOn: on(-20), doneOn: on(-19) }];

/** A reply another child has flagged. The Buddy's words are ones it can really
 *  say in this outline, and a unit test holds them to that. */
export type Talk = readonly { from: "child" | "buddy"; text: string }[];
export const OTHER_FLAGS: readonly { key: string; familyId: string; on: Day; talk: Talk; at: number }[] = [
  {
    key: "r-1",
    familyId: "f07",
    on: on(0),
    at: 3,
    talk: [
      { from: "child", text: "is 3/6 the same as half" },
      { from: "buddy", text: "Let’s slow it down. Which part of that do you already know how to do?" },
      { from: "child", text: "i already did the first part, i wanted to know why" },
      { from: "buddy", text: "I didn’t quite get that. Is it about a question, a feeling, or something else?" },
      { from: "child", text: "ok forget it" },
    ],
  },
  {
    key: "r-2",
    familyId: "f02",
    on: on(-2),
    at: 1,
    talk: [
      { from: "child", text: "bye buddy, kabir is going for dinner" },
      { from: "buddy", text: "Bye Kabir. Your place is saved." },
    ],
  },
  {
    key: "r-3",
    familyId: "f09",
    on: on(-5),
    at: 1,
    talk: [
      { from: "child", text: "can you tell me about cricket" },
      { from: "buddy", text: "I only know the work in your Krama course, so I can’t help much with that. If something about it is bothering you, tell me." },
      { from: "child", text: "nothing is bothering me i just like cricket" },
    ],
  },
];

/** A question another child has said looks wrong. The questions are the
 *  sample ones the outline already holds. */
export const OTHER_REPORTS: readonly { key: string; familyId: string; on: Day; questionId: string; reason: string; given: string }[] = [
  { key: "q-1", familyId: "f05", on: on(-3), questionId: "P5-AREA-04", reason: "My Answer Is Right", given: "26 cm²" },
  { key: "q-2", familyId: "f03", on: on(-5), questionId: "P5-FRAC-08", reason: "The Question Is Confusing", given: "B" },
  { key: "q-3", familyId: "f11", on: on(-1), questionId: "P5-AREA-04", reason: "My Answer Is Right", given: "40 cm" },
];
