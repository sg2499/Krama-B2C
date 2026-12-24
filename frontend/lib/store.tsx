"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { addDays, type Day } from "./dates";
import type { Mode } from "./buddy";
import { KEPT_KEY } from "./kept";
import { emptyRecord, nextFor, openCheck, STEP_SIZE, type Next } from "./path";
import { CURRENT_SKILL_ID } from "./sample/course";
import { DEFAULT_PREFERENCES, SAMPLE_START, startingRecords } from "./sample/family";
import { KEEP, explainTo, inDanger, modeOf, sayTo, type OpenQuestion, type State } from "./talk";
import type { Answer, Language, Preferences, SkillRecord, StepKey } from "./types";

export type { ChatLine, OpenQuestion } from "./talk";

const KEY = KEPT_KEY;

/**
 * Everything the outline remembers. It lives in this browser only and nothing
 * is sent anywhere. From H3 on these same actions call Krama Home's own server,
 * and the screens that use them stay as they are.
 */
function freshState(): State {
  return { met: false, prefs: DEFAULT_PREFERENCES, language: "english", daysAhead: 0, stoppedOn: null, dangerOn: null, told: null, records: startingRecords(), chat: [], openQuestion: null, spoken: {}, recent: [], ownWords: {} };
}

function load(): State {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return { ...freshState(), ...(JSON.parse(raw) as Partial<State>) };
  } catch {
    // Storage is blocked or the copy is unreadable: begin again.
  }
  return freshState();
}

function keepLast(spoken: Record<string, string>): Record<string, string> {
  const entries = Object.entries(spoken);
  return entries.length > KEEP ? Object.fromEntries(entries.slice(-KEEP)) : spoken;
}

type Store = State & {
  mode: Mode;
  today: Day;
  /** The child has said today that they are in danger. */
  dangerToday: boolean;
  recordOf: (skillId: string) => SkillRecord;
  nextOf: (skillId: string) => Next;
  lock: ReturnType<typeof openCheck>;
  meet: (prefs: Preferences) => void;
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
  skipDays: (count: number) => void;
  restartSkill: () => void;
  startOver: () => void;
};

const Context = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State | null>(null);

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
      dangerToday: inDanger(state, today),
      mode: modeOf(state),
      recordOf,
      nextOf: (id) => nextFor(recordOf(id), today),
      lock: openCheck(state.records),
      meet: (prefs) => change((s) => ({ ...s, met: true, prefs })),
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
      say: (text) => change((s) => sayTo(s, text, today)),
      speak: (key, id) => change((s) => (s.spoken[key] === id ? s : { ...s, spoken: keepLast({ ...s.spoken, [key]: id }), recent: [...s.recent, id].slice(-KEEP) })),
      enterQuestion: (question) =>
        change((s) => {
          const answered = s.records[question.skillId]?.[question.step].some((a) => a.questionId === question.questionId);
          return answered || s.openQuestion?.questionId === question.questionId ? s : { ...s, openQuestion: question };
        }),
      tellHow: (skillId, text) => {
        const { said, keep } = explainTo(state, skillId, text, today);
        change(keep);
        return said;
      },
      flag: (id) => change((s) => ({ ...s, chat: s.chat.map((line) => (line.id === id ? { ...line, flagged: true } : line)) })),
      skipDays: (count) => change((s) => ({ ...s, daysAhead: s.daysAhead + count })),
      restartSkill: () =>
        change((s) => {
          const records = { ...s.records };
          delete records[CURRENT_SKILL_ID];
          const ownWords = { ...s.ownWords };
          delete ownWords[CURRENT_SKILL_ID];
          return { ...s, stoppedOn: null, openQuestion: null, ownWords, records };
        }),
      startOver: () => setState(freshState()),
    };
  }, [state, change]);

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
