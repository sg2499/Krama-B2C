import { formatMoment } from "../dates";
import { count, questions, WORTH_A_LOOK } from "./courses";
import type { Refusal } from "./ask";

/** What the pages of one chapter are told by the server, and the words they say it in. */
export type Step = "start" | "practise" | "apply" | "fix" | "check";
export type SkillRow = {
  id: number;
  number: number;
  title: string;
  /** The ones that count: not taken back, and no repeat. */
  questions: number;
  repeats: number;
  takenBack: number;
  moved: number;
  worthALook: number;
  /** Of what is loaded, and of what is signed off. */
  enough: boolean;
  enoughSigned: boolean;
  /** How many a child may be given right now. */
  given: number;
  changes: number;
  isRead: boolean;
  readBy: string | null;
  readAt: string | null;
};
export type SignedOff = { id: number; at: string; who: string; roles: string; questions: number; isThis: boolean };
export type Changes = { new: number; changed: number; moved: number; gone: number };
export type ChapterPage = {
  id: number;
  course: string;
  number: number;
  title: string;
  openedAt: string | null;
  openedBy: string | null;
  mark: string;
  questions: number;
  moved: number;
  worthALook: number;
  signedOff: SignedOff | null;
  changes: Changes;
  /** The skills that don't have enough signed-off questions, by id. */
  short: number[];
  skills: SkillRow[];
  needed: number;
};

export type Words = {
  type: string;
  stem: string;
  picture: string | null;
  options: { letter: string; words: string; right: boolean }[];
  answer: string;
  alsoRight: string[];
  unit: string | null;
  told: string | null;
  hint: string | null;
  working: string | null;
};
export type State = "new" | "changed" | "moved" | "gone";
export type Asked = Words & {
  code: string;
  version: number;
  step: Step;
  writtenFor: Step | null;
  repeatOf: string | null;
  state: State | null;
  worthALook: string[];
  takenBack: { why: string; at: string; by: string | null; source: string } | null;
  /** The old words, while children still get them. */
  stillGiven: Words | null;
};
export type SkillPage = {
  chapter: { id: number; course: string; number: number; title: string; isOpen: boolean; isSigned: boolean };
  skill: { id: number; number: number; title: string; of: number };
  isRead: boolean;
  readBy: string | null;
  readAt: string | null;
  /** How many other skills of the chapter nobody has read as they are now. */
  unread: number;
  next: { id: number; number: number; title: string } | null;
  mark: string;
  questions: Asked[];
  gone: Asked[];
  sentBack: { code: string; why: string; at: string }[];
};

export const COURSES = "/desk/courses";
export const chapterAt = (id: number): string => `/api/control/courses/chapters/${id}`;
export const chapterPage = (id: number): string => `${COURSES}/${id}`;
export const skillPage = (chapter: number, skill: number): string => `${COURSES}/${chapter}/${skill}`;
/** An id in the address is a whole number, or there is no such page. */
export const idIn = (said: string): number | null => (/^[1-9]\d{0,8}$/.test(said) ? Number(said) : null);

/** The steps in the order a child meets them. The two checks share their questions. */
export const STEPS: readonly { step: Step; name: string }[] = [
  { step: "start", name: "Starting Check" },
  { step: "practise", name: "Practise" },
  { step: "apply", name: "Apply" },
  { step: "fix", name: "Fix" },
  { step: "check", name: "Check Alone and Check Again" },
];
export const stepName = (step: Step): string => STEPS.find((s) => s.step === step)!.name;

const ALSO = { name: "same as one taken back", title: "The Same as One Taken Back" };
/** What is worth a second look, in the words the Courses page uses. */
export const worthTitle = (name: string): string => [...WORTH_A_LOOK, ALSO].find((w) => w.name === name)?.title ?? "Worth a Second Look";

export const day = (moment: string): string => formatMoment(moment).split(",")[0]!;
const listed = (parts: string[]): string => (parts.length < 2 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);

/** "3 changed, 2 new and 1 gone". Nothing when nothing is different. */
export function changesSaid(c: Changes): string {
  return listed([
    ...(c.changed ? [`${count(c.changed)} changed`] : []),
    ...(c.new ? [`${count(c.new)} new`] : []),
    ...(c.moved ? [`${count(c.moved)} in another place`] : []),
    ...(c.gone ? [`${count(c.gone)} gone from the file`] : []),
  ]);
}
export const howMany = (c: Changes): number => c.new + c.changed + c.moved + c.gone;

/** Where a chapter stands, for its row and for the line under its title. */
export function standing(isOpen: boolean, signedOffAt: string | null): "Open" | "Signed Off" | "Closed" {
  return isOpen ? "Open" : signedOffAt ? "Signed Off" : "Closed";
}
const skillsSaid = (n: number, of: number): string => `${n} of ${of} skills`;

export const unreadIn = (c: ChapterPage): number => c.skills.filter((s) => !s.isRead && s.questions + s.repeats + s.takenBack > 0).length;

/** The facts of a chapter, one under the other. What each still waits for is said in
 *  it, so nobody has to guess why a button isn't there. */
export type Fact = { name: string; line: string; more?: string };
export function factsOf(c: ChapterPage, may: { open: boolean }): { approved: Fact; read: Fact; signed: Fact; enough: Fact; open: Fact } {
  const sum = (what: "takenBack" | "repeats" | "given") => c.skills.reduce((n, s) => n + s[what], 0);
  const [out, twice, given] = [sum("takenBack"), sum("repeats"), sum("given")];
  const of = c.skills.length;
  const unread = unreadIn(c);
  const { signedOff: s } = c;
  const left = howMany(c.changes);
  const ready = c.questions > 0 && !s?.isThis;
  const shortNow = c.short.length;
  return {
    approved: {
      name: "Approved",
      line: c.questions || out ? `${questions(c.questions)}, each one approved in Curriculum Studio.${twice ? ` ${count(twice)} ${twice === 1 ? "is" : "are"} asked twice, so no child is given ${twice === 1 ? "it" : "them"}.` : ""}${out ? ` ${count(out)} more ${out === 1 ? "is" : "are"} taken back.` : ""}` : "No question of this chapter is loaded.",
    },
    read: {
      name: "Read",
      line: unread ? `${skillsSaid(of - unread, of)}. ${unread === 1 ? "One is" : `${unread} are`} still to be read, or changed since.` : `${skillsSaid(of, of)}, as they are now.`,
    },
    signed: {
      name: "Signed Off",
      line: s ? `${questions(s.questions)}, by ${s.who} (${s.roles}), ${formatMoment(s.at)}.` : "Not yet.",
      ...(s && !s.isThis
        ? { more: left ? `Different since then: ${changesSaid(c.changes)}. Children go on with what was signed off until it is signed off again.` : "Some questions were taken back or brought back since. That worked at once." }
        : ready && unread
          ? { more: "It can be signed off once every skill is read." }
          : {}),
    },
    enough: {
      name: "Enough Questions",
      line: s ? `${skillsSaid(of - shortNow, of)}, counted on what is signed off.` : `${skillsSaid(c.skills.filter((x) => x.enough).length, of)}, counted on what is loaded.`,
    },
    open: {
      name: "Open",
      line: c.openedAt ? `Since ${formatMoment(c.openedAt)}, by ${c.openedBy}. Children can be given ${questions(given)} of it now.` : "Closed. No child sees it.",
      ...(c.openedAt
        ? shortNow ? { more: `${shortNow === 1 ? "One skill has" : `${shortNow} skills have`} run short. Children in ${shortNow === 1 ? "it" : "them"} may have to wait for more questions.` } : {}
        : !s ? { more: "It can be opened once it is signed off." }
          : shortNow ? { more: `It can be opened once every skill has enough signed-off questions. ${shortNow === 1 ? "One doesn’t" : `${shortNow} don’t`} yet.` }
            : may.open ? {} : { more: "An Owner opens it." }),
    },
  };
}
export const canSignOff = (c: ChapterPage): boolean => c.questions > 0 && !c.signedOff?.isThis && !unreadIn(c);
export const canOpen = (c: ChapterPage): boolean => !c.openedAt && c.signedOff !== null && !c.short.length;

/** Said before the button that signs off. Only what is known, never "you have read". */
export function beforeSigning(c: ChapterPage): string[] {
  return [
    `You sign off ${questions(c.questions)}, exactly as they are now.`,
    c.moved ? `${count(c.moved)} of them ${c.moved === 1 ? "is" : "are"} used in another step than the one ${c.moved === 1 ? "it was" : "they were"} written for. You sign that off too.` : "Each one is used in the step it was written for.",
    ...(c.worthALook ? [`${count(c.worthALook)} ${c.worthALook === 1 ? "is" : "are"} marked as worth a second look.`] : []),
    c.openedAt ? "This chapter is open, so children get this set at once, in place of the one before." : "No child sees it before the chapter is opened.",
  ];
}

export type Row = { state: string; line: string };
/** The last column of the Courses page. */
export function rowOf(c: { isOpen: boolean; signedOffAt: string | null; changes: number; short: number }): Row {
  const waits = c.changes ? `${count(c.changes)} ${c.changes === 1 ? "change" : "changes"} not signed off` : "";
  const short = c.isOpen && c.short ? `${c.short} ${c.short === 1 ? "skill" : "skills"} short` : "";
  return { state: standing(c.isOpen, c.signedOffAt), line: [waits, short].filter(Boolean).join(", ") };
}

export const DONE_NOT_READ: Refusal = { code: "NO_ANSWER", message: "It is done, but this page couldn’t be read again. Reload it to see how things stand now." };
