"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { addDays, type Day } from "./dates";
import type { Mode } from "./buddy";
import { CONTROL_KEY, buddyForEveryone } from "./forEveryone";
import { KEPT_KEY } from "./kept";
import { handed, received } from "./handOver";
import { beginAgain, helloFirst, helloWaits, meet, meetBuddy, named, openState, report, setBuddy } from "./home";
import { emptyRecord, nextFor, openCheck, STEP_SIZE, type Next } from "./path";
import { CURRENT_SKILL_ID } from "./sample/course";
import { SAMPLE_START } from "./sample/family";
import { KEEP, buddyNow, buddyTab, explainTo, hasBuddy, inDanger, modeOf, sayTo, type BuddyNow, type OpenQuestion, type State } from "./talk";
import type { Answer, BuddyChoice, Language, Preferences, SkillRecord, StepKey } from "./types";

export type { ChatLine, OpenQuestion } from "./talk";

const KEY = KEPT_KEY;

/**
 * Everything the outline remembers. It lives in this browser only and nothing
 * is sent anywhere. From H3 on these same actions call Krama Home's own server,
 * and the screens that use them stay as they are.
 */
function load(): State {
  const answer = handed();
  let raw: string | null | undefined;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    // This browser keeps nothing: raw stays unknown, and the Buddy stays off.
  }
  const state = named(openState(raw, answer));
  if (answer) {
    try {
      // A parent's yes or no is kept before anything is shown, so a reload on
      // the very first screen can't lose it.
      window.localStorage.setItem(KEY, JSON.stringify(state));
      received();
    } catch {
      // It can't be kept, so it goes on waiting in this page's memory.
    }
  }
  return state;
}

function keepLast(spoken: Record<string, string>): Record<string, string> {
  const entries = Object.entries(spoken);
  return entries.length > KEEP ? Object.fromEntries(entries.slice(-KEEP)) : spoken;
}

/** Whether Krama has the Buddy on for everyone, asked of Krama's own record.
 *  This side reads that one answer and never writes there. */
function kramaNow(): BuddyChoice {
  try {
    return buddyForEveryone(window.localStorage.getItem(CONTROL_KEY));
  } catch {
    return "off";
  }
}
function listenToKrama(tell: () => void) {
  window.addEventListener("storage", tell);
  // A page brought back by the Back button was asleep, and heard nothing.
  window.addEventListener("pageshow", tell);
  return () => {
    window.removeEventListener("storage", tell);
    window.removeEventListener("pageshow", tell);
  };
}

type Store = State & {
  mode: Mode;
  today: Day;
  /** Why the Buddy is here, or why it isn't. */
  buddyNow: BuddyNow;
  /** It is here: on for everyone, on for this child, and met. */
  withBuddy: boolean;
  /** The Buddy has a place in the menu. */
  buddyTab: boolean;
  /** A message was sent just as the Buddy went off, so nobody answered it. */
  unanswered: boolean;
  /** The Buddy was turned on later, and says hello before this page opens. */
  helloBefore: (path: string) => boolean;
  /** The Buddy was turned on while a check is open, and waits for its end. */
  helloWaits: boolean;
  /** The child has said today that they are in danger. */
  dangerToday: boolean;
  recordOf: (skillId: string) => SkillRecord;
  nextOf: (skillId: string) => Next;
  lock: ReturnType<typeof openCheck>;
  /** `heard`: it was the Buddy who said hello, not the page. */
  meet: (prefs: Preferences, heard: boolean) => void;
  meetBuddy: (heard: boolean) => void;
  setBuddy: (choice: BuddyChoice) => void;
  setPrefs: (prefs: Partial<Preferences>) => void;
  setLanguage: (language: Language) => void;
  saveAnswer: (skillId: string, step: Exclude<StepKey, "learn">, answer: Omit<Answer, "on">) => void;
  noteHelp: (skillId: string, questionId: string) => void;
  finishLesson: (skillId: string) => void;
  openCheckFor: (skillId: string, step: "check" | "followup") => void;
  finishRecovery: (skillId: string) => void;
  stopForToday: () => void;
  say: (text: string) => void;
  speak: (key: string, id: string) => void;
  enterQuestion: (question: OpenQuestion) => void;
  /** The child explains a skill to the Buddy. Returns what the Buddy says. */
  tellHow: (skillId: string, text: string) => string;
  flag: (id: number) => void;
  report: (questionId: string, reason: string, given: string | null) => void;
  skipDays: (count: number) => void;
  restartSkill: () => void;
  startOver: () => void;
};

const Context = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State | null>(null);
  const krama = useSyncExternalStore<BuddyChoice>(listenToKrama, kramaNow, () => "off");
  const [unanswered, setUnanswered] = useState(false);
  // Back again: the next time it goes is a new time, and nothing waits from this one.
  useEffect(() => {
    if (krama === "on") setUnanswered(false);
  }, [krama]);

  useEffect(() => setState(load()), []);
  // Two tabs, one child: when the other tab saves, this one takes it in. Without
  // this, the older tab's next save would wipe out the newer tab's answers.
  useEffect(() => {
    const takeIn = (event: StorageEvent) => {
      if (event.key === KEY || event.key === null) setState(load());
    };
    window.addEventListener("storage", takeIn);
    return () => window.removeEventListener("storage", takeIn);
  }, []);
  useEffect(() => {
    if (!state) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // The outline still works, it just forgets when the page closes.
    }
  }, [state]);

  const change = useCallback((update: (s: State) => State) => setState((s) => (s ? update(s) : s)), []);

  const store = useMemo<Store | null>(() => {
    if (!state) return null;
    const today = addDays(SAMPLE_START, state.daysAhead);
    const recordOf = (id: string) => state.records[id] ?? emptyRecord();
    const editRecord = (id: string, edit: (r: SkillRecord) => SkillRecord) =>
      change((s) => ({ ...s, stoppedOn: null, records: { ...s.records, [id]: edit(s.records[id] ?? emptyRecord()) } }));
    return {
      ...state,
      today,
      buddyNow: buddyNow(state, krama),
      withBuddy: hasBuddy(state, krama),
      buddyTab: buddyTab(state),
      unanswered,
      helloBefore: (path) => helloFirst(state, path, krama),
      helloWaits: helloWaits(state, krama),
      dangerToday: inDanger(state, today),
      mode: modeOf(state),
      recordOf,
      nextOf: (id) => nextFor(recordOf(id), today),
      lock: openCheck(state.records),
      meet: (prefs, heard) => change((s) => meet(s, prefs, heard)),
      meetBuddy: (heard) => change((s) => meetBuddy(s, heard)),
      setBuddy: (choice) => change((s) => setBuddy(s, choice)),
      setPrefs: (prefs) => change((s) => ({ ...s, prefs: { ...s.prefs, ...prefs } })),
      setLanguage: (language) => change((s) => ({ ...s, language })),
      saveAnswer: (id, step, given) => {
        change((s) => (s.openQuestion?.questionId === given.questionId ? { ...s, openQuestion: null } : s));
        editRecord(id, (r) => {
          const answer: Answer = { ...given, helped: given.helped || Boolean(r.helpedOn?.includes(given.questionId)), on: today };
          if (step === "check" || step === "followup") {
            const check = r[step] ?? { openedOn: today, answers: [] };
            if (check.finishedOn || check.answers.some((a) => a.questionId === answer.questionId)) return r;
            const answers = [...check.answers, answer];
            return { ...r, [step]: { ...check, answers, ...(answers.length >= STEP_SIZE[step] ? { finishedOn: today } : {}) } };
          }
          if (r[step].some((a) => a.questionId === answer.questionId)) return r;
          return { ...r, [step]: [...r[step], answer] };
        });
      },
      noteHelp: (id, questionId) =>
        editRecord(id, (r) => (r.helpedOn?.includes(questionId) ? r : { ...r, helpedOn: [...(r.helpedOn ?? []), questionId] })),
      finishLesson: (id) => editRecord(id, (r) => (r.learnedOn ? r : { ...r, learnedOn: today })),
      openCheckFor: (id, step) => editRecord(id, (r) => (r[step] ? r : { ...r, [step]: { openedOn: today, answers: [] } })),
      finishRecovery: (id) => editRecord(id, (r) => ({ ...r, recoveredOn: today })),
      stopForToday: () => change((s) => ({ ...s, stoppedOn: today })),
      say: (text) => {
        // Krama is asked again as it is sent: the screen may be a moment behind.
        setUnanswered(!hasBuddy(state, kramaNow()));
        change((s) => sayTo(s, text, today, kramaNow()));
      },
      speak: (key, id) => change((s) => (s.spoken[key] === id ? s : { ...s, spoken: keepLast({ ...s.spoken, [key]: id }), recent: [...s.recent, id].slice(-KEEP) })),
      enterQuestion: (question) =>
        change((s) => {
          const answered = s.records[question.skillId]?.[question.step].some((a) => a.questionId === question.questionId);
          return answered || s.openQuestion?.questionId === question.questionId ? s : { ...s, openQuestion: question };
        }),
      tellHow: (skillId, text) => {
        const { said, keep } = explainTo(state, skillId, text, today, kramaNow());
        setUnanswered(!said);
        change((s) => keep(s, kramaNow()));
        return said;
      },
      flag: (id) => change((s) => ({ ...s, chat: s.chat.map((line) => (line.id === id ? { ...line, flagged: true } : line)) })),
      report: (questionId, reason, given) => change((s) => report(s, questionId, reason, given, today)),
      skipDays: (count) => change((s) => ({ ...s, daysAhead: s.daysAhead + count })),
      restartSkill: () =>
        change((s) => {
          const records = { ...s.records };
          delete records[CURRENT_SKILL_ID];
          const ownWords = { ...s.ownWords };
          delete ownWords[CURRENT_SKILL_ID];
          return { ...s, stoppedOn: null, openQuestion: null, ownWords, records };
        }),
      startOver: () => change(beginAgain),
    };
  }, [state, change, krama, unanswered]);

  if (!store) return <OpeningScreen />;
  return <Context.Provider value={store}>{children}</Context.Provider>;
}

function OpeningScreen() {
  return (
    <div className="flex min-h-dvh items-center justify-center p-6" role="status">
      <p className="font-display text-xl text-content-muted">Opening Krama Home</p>
    </div>
  );
}

export function useHome(): Store {
  const store = useContext(Context);
  if (!store) throw new Error("useHome is only for screens inside StoreProvider");
  return store;
}
