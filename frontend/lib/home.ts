import { DEFAULT_PREFERENCES, startingRecords } from "./sample/family";
import type { Day } from "./dates";
import { emptyRecord, openCheck } from "./path";
import { buddyNow, type State } from "./talk";
import type { BuddyChoice, Preferences, SkillRecord } from "./types";

/** How the outline's one record begins, is read back, and changes when a parent
 *  says yes or no to the Buddy. Kept apart from the screens so it can be tested. */
export function freshState(buddy: BuddyChoice = "on"): State {
  return { met: false, buddy, metBuddy: false, prefs: DEFAULT_PREFERENCES, language: "english", daysAhead: 0, stoppedOn: null, dangerOn: null, told: null, records: startingRecords(), chat: [], openQuestion: null, spoken: {}, recent: [], ownWords: {}, reports: [], run: "" };
}

/**
 * The record this browser holds, with the answer a parent has just given in
 * joining, if there is one. `raw` is null when nothing is kept here yet and
 * undefined when the browser would not say.
 *
 * It fails to No. A record that can't be read may have held a parent's No, so
 * the Buddy stays off. Only a readable record from before the question was
 * asked counts as a yes.
 */
export function openState(raw: string | null | undefined, handed: BuddyChoice | null = null): State {
  if (raw === null) return freshState(handed ?? "on");
  try {
    const kept = JSON.parse(raw ?? "") as Partial<State> | null;
    if (kept && typeof kept === "object" && !Array.isArray(kept)) {
      const buddy = handed ?? (kept.buddy === undefined || kept.buddy === "on" ? "on" : "off");
      return { ...freshState(), ...kept, buddy, metBuddy: kept.metBuddy ?? kept.met === true };
    }
  } catch {
    // Unreadable, or the browser keeps nothing: begin again, without the Buddy.
  }
  return freshState(handed ?? "off");
}

/** "Start the Outline Over" forgets the child's work, never a parent's answer. */
export const beginAgain = (s: State): State => named(freshState(s.buddy));

/** Gives a record its name, once. */
export const named = (s: State): State => (s.run ? s : { ...s, run: Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => n.toString(16).padStart(2, "0")).join("") });

export const setBuddy = (s: State, buddy: BuddyChoice): State => ({ ...s, buddy });
/** The first screens are finished. `heard` is whether it was the Buddy who said
 *  hello on them. If it was off just then, it still has to: that it is an AI,
 *  and that parents can read everything. */
export const meet = (s: State, prefs: Preferences, heard: boolean): State => ({ ...s, met: true, metBuddy: metNow(s, heard), prefs });
export const meetBuddy = (s: State, heard: boolean): State => ({ ...s, metBuddy: metNow(s, heard) });
/** It never arrives in the middle of a check. */
const metNow = (s: State, heard: boolean): boolean => s.metBuddy || (heard === true && s.buddy === "on" && !openCheck(s.records));

/**
 * One skill's record is changed, and the day is a working day again. When there
 * is nothing to change, it is the very same state, so a page that notes
 * something as it is drawn comes to rest.
 */
export function editRecord(s: State, id: string, how: (r: SkillRecord) => SkillRecord): State {
  const was = s.records[id] ?? emptyRecord();
  const now = how(was);
  return now === was && s.stoppedOn === null ? s : { ...s, stoppedOn: null, records: { ...s.records, [id]: now } };
}

/** A child says a question looks wrong. Once for each question. */
export const report = (s: State, questionId: string, reason: string, given: string | null, on: Day): State => (s.reports.some((r) => r.questionId === questionId) ? s : { ...s, reports: [...s.reports, { questionId, reason, given, on }] });

type Child = Pick<State, "met" | "buddy" | "metBuddy" | "records">;

/** Turned on later, the Buddy still says first that it is an AI and that
 *  parents can read everything. An open check is finished before that. */
export const helloDue = (s: Child, krama: BuddyChoice): boolean => s.met && buddyNow(s, krama) === "not-met" && !openCheck(s.records);

/** Turned on while a check is open: it waits for the last answer, whichever page
 *  is opened, the first screens included. */
export const helloWaits = (s: Child, krama: BuddyChoice): boolean => s.met && buddyNow(s, krama) === "not-met" && Boolean(openCheck(s.records));

/** Pages the hello never gets in the way of: where a parent has just turned the
 *  Buddy on, and where a child finds a person to talk to. */
const LEFT_ALONE = ["/account", "/talk-to-someone"];
export const helloFirst = (s: Child, path: string, krama: BuddyChoice): boolean => helloDue(s, krama) && !LEFT_ALONE.includes(path);
