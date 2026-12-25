import type { Day } from "./dates";
import type { BuddyChoice } from "./types";

/**
 * What Krama has set for every child at once. It is in Krama's own record, not
 * in a family's. Krama Control writes that record; a child's screens only read
 * this one answer from it, with the same function, so the two sides can't
 * disagree. From H5 on the server says it.
 */
export const CONTROL_KEY = "krama-control-outline-1";

/** One thing Krama did. Lines are only ever added. */
export type Line = {
  id: number;
  on: Day;
  /** A role, never a person's name. */
  who: "Krama Admin";
  what: string;
  /** The message, question, family or setting it was done to. */
  about: string;
  before: string;
  after: string;
  reason: string;
  undoes?: number;
};

const isLine = (e: unknown): e is Line => {
  const x = e as Line | null;
  return typeof x === "object" && x !== null && typeof x.id === "number" && [x.on, x.what, x.about, x.before, x.after, x.reason].every((v) => typeof v === "string");
};

/** Null when the record can't be read, so nobody takes it for an empty one. */
export function parseLines(raw: string | null | undefined): Line[] | null {
  if (raw === null) return [];
  try {
    const kept = JSON.parse(raw ?? "") as { entries?: unknown } | null;
    return Array.isArray(kept?.entries) && kept.entries.every(isLine) ? kept.entries : null;
  } catch {
    return null;
  }
}

/** The last time this was done to this thing, unless it was undone. */
export function lastStanding<L extends Line>(lines: readonly L[], what: string, about: string): L | undefined {
  const gone = new Set(lines.flatMap((e) => (e.undoes === undefined ? [] : [e.undoes])));
  return lines.findLast((e) => e.what === what && e.about === about && !gone.has(e.id));
}

/** The Buddy's switch, as it is written in the list. */
export const SWITCH = { what: "switch-buddy", about: "buddy", on: "On", off: "Off" } as const;

export function buddyIn(lines: readonly Line[]): BuddyChoice {
  const last = lastStanding(lines, SWITCH.what, SWITCH.about);
  return !last || last.after === SWITCH.on ? "on" : "off";
}

/** On until Krama turns it off. It fails to off: a record that can't be read
 *  may have held that. */
export function buddyForEveryone(raw: string | null | undefined): BuddyChoice {
  const lines = parseLines(raw);
  return lines ? buddyIn(lines) : "off";
}
