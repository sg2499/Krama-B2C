import { OPEN_NOW } from "./openNow";
import { SAMPLE_CHILD, SAMPLE_CODE, SAMPLE_PARENT, SAMPLE_SIGN_IN } from "./sample/joining";

/**
 * Joining, worked out apart from the screens: what a parent may type, and which
 * step may be open. In H3 the server holds the same rules and has the last
 * word. Passwords are never part of what the steps share.
 */
export type JoinStep = "you" | "confirm" | "your-say" | "your-child" | "sign-in" | "ready";
export const JOIN_STEPS: readonly { id: JoinStep; name: string; href: string }[] = [
  { id: "you", name: "You", href: "/join" },
  { id: "confirm", name: "Confirm", href: "/join/confirm" },
  { id: "your-say", name: "Your Say", href: "/join/your-say" },
  { id: "your-child", name: "Your Child", href: "/join/your-child" },
  { id: "sign-in", name: "Your Child’s Sign-In", href: "/join/sign-in" },
  { id: "ready", name: "Ready", href: "/join/ready" },
];

// ------------------------------------------------------------ what is typed
export const cleanEmail = (typed: string) => typed.trim().toLowerCase();
export const cleanSignInName = (typed: string) => typed.trim().toLowerCase();

/** The ten digits, without +91, a leading 0, spaces or dashes; null if it can't be read. */
export function cleanMobile(typed: string): string | null {
  if (!/^[+\d\s().-]+$/.test(typed)) return null;
  const digits = typed.replace(/\D/g, "").replace(/^(?:0091|91(?=\d{10}$)|0(?=\d{10}$))/, "");
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

export function nameProblem(typed: string): string | null {
  const name = typed.trim();
  if (!name) return "Please write a name here.";
  if (name.length > 60) return "That is longer than we can keep. A shorter form is fine.";
  return /^\p{L}[\p{L}\p{M}\s.'’-]*$/u.test(name) ? null : "A name has letters only. Please take out any numbers or signs.";
}

export function emailProblem(typed: string): string | null {
  const email = cleanEmail(typed);
  if (!email) return "Please write your email. The code goes there.";
  return email.length <= 254 && !email.includes("..") && /^[^\s@]+@(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(email) ? null : "That doesn’t look like a full email address. It should read like name@example.com.";
}

export function mobileProblem(typed: string): string | null {
  if (!typed.trim()) return "Please write your mobile number.";
  return cleanMobile(typed) ? null : "Please write a 10-digit Indian mobile number.";
}

export function signInNameProblem(typed: string, taken: readonly string[]): string | null {
  const name = cleanSignInName(typed);
  if (!name) return "Please choose a sign-in name.";
  if (!/^[a-z]/.test(name)) return "Begin the sign-in name with an English letter, a to z.";
  if (name.length < 4 || name.length > 20) return "Use 4 to 20 letters, numbers or dots.";
  if (!/^[a-z0-9]+(?:\.[a-z0-9]+)*$/.test(name)) return "Use only English letters, numbers, and a dot between two parts.";
  return taken.includes(name) ? `“${name}” is taken. Try adding something your child likes, such as ${name.slice(0, 13).replace(/\.$/, "")}.kite.` : null;
}

export const PASSWORD_LENGTH = 10;
const EASY = /password|qwerty|abcdefg|letmein|iloveyou|krama|123456/;

/** A draft for H3 to settle: long rather than complicated. */
export function passwordProblem(typed: string, about: { childName?: string; signInName?: string; mobile?: string }): string | null {
  const plain = typed.toLowerCase();
  if (!typed) return "Please choose a password.";
  if ([...typed].length < PASSWORD_LENGTH) return `Make it ${PASSWORD_LENGTH} characters or more. Three short words are easy to remember.`;
  if ([...typed].length > 64) return "That is too long. Keep it to 64 characters.";
  const mobile = about.mobile ? cleanMobile(about.mobile) : null;
  if (/^[\d\s+-]+$/.test(typed)) return "Numbers alone are easy to guess. Use words as well.";
  if (EASY.test(plain) || new Set(plain).size < 5) return "That one is easy to guess. Try three short words that don’t belong together.";
  const own = [about.childName, about.signInName].map((x) => x?.trim().toLowerCase()).filter((x): x is string => Boolean(x && x.length > 2));
  if (mobile && plain.replace(/[\s-]/g, "").includes(mobile)) return "Leave out your mobile number. Too many people know it.";
  return own.some((x) => plain.includes(x)) ? "Leave out your child’s name and sign-in name. They are the first guess." : null;
}

export const BOARDS = ["CBSE", "ICSE"] as const;
export const CLASSES = [5, 6, 7, 8, 9, 10] as const;
export type Board = (typeof BOARDS)[number];
/** One class of one board is open. Everything else is said to be closed. */
export const isOpen = (board: Board | null, classNumber: number | null) => OPEN_NOW.some((o) => o.board === board && o.classNumber === classNumber);

// --------------------------------------------------------------- the steps
export type Parent = { name: string; email: string; mobile: string };
export type Child = { firstName: string; board: Board | null; classNumber: number | null };
export type Consent = { account: boolean; buddy: "yes" | "no" | null };
export type Joining = {
  parent: Parent;
  /** The address the code went to, and the one that was confirmed. */
  codeSentTo: string | null;
  confirmed: string | null;
  consent: Consent;
  agreed: boolean;
  child: Child;
  childSaved: boolean;
  signInName: string | null;
  /** A second child of a parent who has joined before. */
  another: boolean;
};

export function freshJoining(): Joining {
  return {
    parent: { ...SAMPLE_PARENT },
    codeSentTo: null,
    confirmed: null,
    consent: { account: false, buddy: null },
    agreed: false,
    child: { ...SAMPLE_CHILD },
    childSaved: false,
    signInName: null,
    another: false,
  };
}
/** The same parent's contact, and everything else asked again for this child. */
export const anotherChild = (s: Joining): Joining => ({ ...freshJoining(), parent: s.parent, child: { ...SAMPLE_CHILD, firstName: "" }, another: true });

export const setParent = (s: Joining, parent: Partial<Parent>): Joining => ({ ...s, parent: { ...s.parent, ...parent } });
export const sendCode = (s: Joining): Joining => ({ ...s, codeSentTo: cleanEmail(s.parent.email) });
export const confirmEmail = (s: Joining): Joining => ({ ...s, confirmed: s.codeSentTo });
export const isConfirmed = (s: Joining) => s.confirmed !== null && s.confirmed === s.codeSentTo;
/** Any change to what was agreed has to be agreed to again. */
export const setConsent = (s: Joining, consent: Partial<Consent>): Joining => ({ ...s, agreed: false, consent: { ...s.consent, ...consent } });
export const agree = (s: Joining): Joining => ({ ...s, agreed: s.consent.account && s.consent.buddy !== null });
export const setChild = (s: Joining, child: Partial<Child>): Joining => ({ ...s, childSaved: false, signInName: null, child: { ...s.child, ...child } });
export const saveChild = (s: Joining): Joining => ({ ...s, childSaved: nameProblem(s.child.firstName) === null && isOpen(s.child.board, s.child.classNumber) });
export const saveSignIn = (s: Joining, name: string): Joining => ({ ...s, signInName: cleanSignInName(name) });

export function firstUnfinished(s: Joining): JoinStep {
  const { name, email, mobile } = s.parent;
  if (nameProblem(name) || emailProblem(email) || mobileProblem(mobile) || s.codeSentTo !== cleanEmail(email)) return "you";
  if (!isConfirmed(s)) return "confirm";
  if (!s.agreed) return "your-say";
  if (!s.childSaved) return "your-child";
  return s.signInName ? "ready" : "sign-in";
}
const place = (id: JoinStep) => JOIN_STEPS.findIndex((x) => x.id === id);
/** A step opens when everything before it is done. Going back is always open. */
export const mayOpen = (s: Joining, step: JoinStep) => place(step) <= place(firstUnfinished(s));
export const stepHref = (id: JoinStep) => JOIN_STEPS[place(id)]!.href;

// ---------------------------------------------------------------- the code
export const CODE_TRIES = 5;
export type CodeTry = { state: "asking" | "wrong" | "closed" | "right"; wrong: number };
export const freshCode = (): CodeTry => ({ state: "asking", wrong: 0 });
export function tryCode(c: CodeTry, typed: string): CodeTry {
  if (c.state === "closed") return c;
  if (typed === SAMPLE_CODE) return { ...c, state: "right" };
  const wrong = c.wrong + 1;
  return { state: wrong >= CODE_TRIES ? "closed" : "wrong", wrong };
}

// ------------------------------------------------------------- signing in
/** The same words for a wrong name and a wrong password, so that nobody can
 *  find out which names exist. */
export const NOT_TOGETHER = "That sign-in name and password don’t go together. Check both and try again.";
/** After this many wrong tries the page points to a new password. It never
 *  shuts a child out, or anyone could do it to them from outside. */
export const HELP_AFTER = 3;
export const signsIn = (name: string, password: string) => cleanSignInName(name) === SAMPLE_SIGN_IN.name && password === SAMPLE_SIGN_IN.password;
