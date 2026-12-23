"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { addDays, type Day } from "./dates";
import { buddyReply, type BuddyReply, type Mode, type Tone } from "./buddy";
import { chooseLine, lineText } from "./lines";
import type { Meaning } from "./listening";
import { KEPT_KEY } from "./kept";
import { learnerFrom } from "./memory";
import { emptyRecord, nextFor, openCheck, STEP_SIZE, type Next } from "./path";
import { CURRENT_SKILL_ID, TITLES, findSkill } from "./sample/course";
import { CHILD, DEFAULT_PREFERENCES, SAMPLE_START, startingRecords } from "./sample/family";
import type { Answer, Language, Preferences, SkillRecord, StepKey } from "./types";

/**
 * Everything the outline remembers. It lives in this browser only and nothing
 * is sent anywhere. From H3 on these same actions call Krama Home's own server,
 * and the screens that use them stay as they are.
 */
export type ChatLine = { id: number; from: "child" | "buddy"; text: string; tone?: Tone; key?: string; flagged?: boolean };

/** The question a child is part of the way through. It stays open when they
 *  leave the page, so Maths help found anywhere else still counts as help. */
export type OpenQuestion = { skillId: string; step: Exclude<StepKey, "learn" | "check" | "followup">; questionId: string };

type State = {
  met: boolean;
  prefs: Preferences;
  language: Language;
  daysAhead: number;
  /** The day the child last chose "Stop Here for Today". */
  stoppedOn: Day | null;
  records: Record<string, SkillRecord>;
  chat: ChatLine[];
  openQuestion: OpenQuestion | null;
  /** Which wording was used where, so a page reads the same until it changes. */
  spoken: Record<string, string>;
  /** Wordings used lately, oldest first, so none comes back too soon. */
  recent: string[];
  /** How the child explained a skill, in their own words. */
  ownWords: Record<string, string>;
};

const KEEP = 150;

const KEY = KEPT_KEY;

function freshState(): State {
  return { met: false, prefs: DEFAULT_PREFERENCES, language: "english", daysAhead: 0, stoppedOn: null, records: startingRecords(), chat: [], openQuestion: null, spoken: {}, recent: [], ownWords: {} };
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

function modeOf(s: State): Mode {
  if (openCheck(s.records)) return "check";
  return s.openQuestion?.step === "start" ? "start" : "open";
}

function replyTo(text: string, s: State, today: Day): BuddyReply {
  const buddy = s.chat.filter((line) => line.from === "buddy");
  const q = s.openQuestion;
  const content = q ? findSkill(q.skillId)?.skill.content : undefined;
  const question = q && content ? content.questions.find((x) => x.id === q.questionId) : undefined;
  return buddyReply(text, {
    language: s.language,
    mode: modeOf(s),
    name: CHILD.firstName,
    learner: learnerFrom({ records: s.records, titles: TITLES, currentId: CURRENT_SKILL_ID, today, prefs: s.prefs }),
    recent: s.recent,
    afterDanger: buddy.slice(-2).some((line) => line.tone === "danger"),
    question: question && content && q ? { hint: question.hint ?? content.startHint, hinted: Boolean(s.records[q.skillId]?.helpedOn?.includes(q.questionId)) } : null,
    lastMaths: (buddy.findLast((line) => line.tone === "maths" && line.key !== "hint")?.key as Meaning | undefined) ?? null,
  });
}

function withExchange(s: State, text: string, reply: BuddyReply): State {
  const id = (s.chat.at(-1)?.id ?? 0) + 1;
  return {
    ...s,
    recent: [...s.recent, reply.id].slice(-KEEP),
    chat: [...s.chat, { id, from: "child", text }, { id: id + 1, from: "buddy", text: reply.text, tone: reply.tone, key: reply.key }],
  };
}

type Store = State & {
  mode: Mode;
  today: Day;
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
      say: (text) =>
        change((s) => {
          const reply = replyTo(text, s, today);
          // Maths help counts as help on the question in hand, wherever it was given.
          const q = s.openQuestion;
          const helps = reply.tone === "maths" && q !== null && q.step !== "start";
          const record = helps ? (s.records[q.skillId] ?? emptyRecord()) : null;
          const records =
            helps && record && !record.helpedOn?.includes(q.questionId)
              ? { ...s.records, [q.skillId]: { ...record, helpedOn: [...(record.helpedOn ?? []), q.questionId] } }
              : s.records;
          return withExchange({ ...s, records }, text, reply);
        }),
      speak: (key, id) => change((s) => (s.spoken[key] === id ? s : { ...s, spoken: keepLast({ ...s.spoken, [key]: id }), recent: [...s.recent, id].slice(-KEEP) })),
      enterQuestion: (question) =>
        change((s) => {
          const answered = s.records[question.skillId]?.[question.step].some((a) => a.questionId === question.questionId);
          return answered || s.openQuestion?.questionId === question.questionId ? s : { ...s, openQuestion: question };
        }),
      tellHow: (skillId, text) => {
        // Read for safety first: a child may use any box to say something hard.
        const heard = replyTo(text, state, today);
        const urgent = heard.tone === "danger" || heard.tone === "care" || heard.tone === "privacy";
        const id = chooseLine("explain-thanks", state.recent);
        const reply: BuddyReply = urgent ? heard : { id, key: "explain-thanks", tone: "about", text: lineText(id, state.language) };
        change((s) => withExchange(urgent ? s : { ...s, ownWords: { ...s.ownWords, [skillId]: text } }, text, reply));
        return reply.text;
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
