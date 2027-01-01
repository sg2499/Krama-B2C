import type { Place } from "../menu";

export type Role = "owner" | "message reader" | "academic reviewer";
export type Me = { name: string; signInName: string; roles: Role[]; backUpCodesLeft: number; idleInSeconds: number; idleAfterSeconds: number; endsInSeconds: number };
export type Square = { ticket: string; secret: string; square: string };
export type Device = { id: string; device: string; startedAt: string; lastUsedAt: string; here: boolean };
export type Person = { id: string; name: string; signInName: string; roles: Role[]; state: "ready" | "not set up" | "off"; lastSignedInAt: string | null };
export type Line = { id: number; at: string; who: string; roles: string; what: string; about: string; before: string; after: string; reason: string };
export type Broken = { day: string; page: string; kind: string; build: string; place: string; times: number };

export const ROLE_NAMES: Record<Role, string> = { owner: "Owner", "message reader": "Message Reader", "academic reviewer": "Academic Reviewer" };
export const isOwner = (me: Me): boolean => me.roles.includes("owner");
export const seesCourses = (me: Me): boolean => isOwner(me) || me.roles.includes("academic reviewer");
export const rolesSaid = (roles: Role[]): string => roles.map((r) => ROLE_NAMES[r]).join(", ");

/** What each role is for, and what of it is here today. A page never promises
 *  what isn't there (U3), so this changes with the ships that bring it. */
export const ROLE_LINES: Record<Role, string> = {
  owner: "May do everything in Krama Control.",
  "message reader": "Will read worrying messages and flagged replies. No family is here yet, so there is nothing to read.",
  "academic reviewer": "Reads each chapter’s questions on Courses, signs a chapter off, and takes a faulty question back. Will sign off lessons and wording later.",
};

/** Where a person starts. */
export const firstPage = (me: Me): string => (isOwner(me) ? "/desk/people" : seesCourses(me) ? "/desk/courses" : "/desk/your-sign-in");

/** Seconds until the page has to be covered, if nothing more is asked. */
export const secondsLeft = (me: Me): number => Math.max(0, Math.min(me.idleInSeconds, me.endsInSeconds));

/** How long a sign-in lasts, as the server has it today. While every family is made
 *  up it lasts a working day whether it is used or not. */
export const lastsFor = (me: Pick<Me, "idleAfterSeconds">): string =>
  me.idleAfterSeconds < 12 * 3600 ? `A sign-in ends by itself after ${me.idleAfterSeconds / 60} minutes without use, and after 12 hours at most.` : "A sign-in ends by itself after 12 hours.";

/** "ABCD EFGH ...": how the app's own key is read out, four at a time. */
export const inFours = (secret: string): string => secret.replace(/(.{4})(?=.)/g, "$1 ");

/** Which places each role has. The server refuses the others anyway. */
export function placesFor(me: Me): Place[] {
  const mine: Place = { href: "/desk/your-sign-in", label: "Your Sign-In" };
  const learning: Place = { href: "/desk/courses", label: "Learning", pages: [{ href: "/desk/courses", label: "Courses" }] };
  if (!isOwner(me)) return seesCourses(me) ? [learning, mine] : [mine];
  return [
    learning,
    {
      href: "/desk/people",
      label: "Krama’s Side",
      pages: [
        { href: "/desk/people", label: "People at Krama" },
        { href: "/desk/history", label: "Change History" },
        { href: "/desk/pages-that-broke", label: "Pages That Broke" },
      ],
    },
    mine,
  ];
}
