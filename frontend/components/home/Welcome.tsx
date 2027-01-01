"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Climb, lightAt } from "@/components/path/Climb";
import { DaysField, MinutesField, TestDay } from "@/components/Choosing";
import { TalkIcon } from "@/components/shell/TalkToSomeone";
import { Button } from "@/components/ui/Button";
import { Refused } from "@/components/ui/Refused";
import { useSending } from "@/components/ui/useSending";
import { climbOf } from "@/lib/climb";
import { goldEnd } from "@/lib/gold";
import { toSend, type Choices, type Subject } from "@/lib/home/child";
import { fill } from "@/lib/lines";
import { emptyRecord, stepStates } from "@/lib/path";
import { PLAIN_WELCOME as SAY, TALK_TO_SOMEONE } from "@/lib/plain";
import { cn } from "@/lib/utils";
import { useChild } from "./Home";
import { NotMe } from "./SignOut";
import { useChoices } from "./useChoices";

/** The first questions, and the same ones again when something has changed. The
 *  page asks them: the Buddy is not here yet (ship 17). */
export function Welcome() {
  const { choices, refusal, load } = useChoices();
  if (choices) return <Asking before={choices} />;
  return (
    <div className="k-stage k-under-top">
      <div className="k-row">
        <div className="k-stage-card k-sheet">
          <div className="k-card-in">
            {refusal ? (
              <div className="grid gap-4">
                <Refused refusal={refusal} />
                <Button size="xl" onClick={() => void load()}>Try Again</Button>
              </div>
            ) : (
              <p role="status" className="leading-relaxed text-content-muted">Opening your questions</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Asking({ before }: { before: Choices }) {
  const { me, call, refresh } = useChild();
  const router = useRouter();
  const [draft, setDraft] = useState(before);
  const [page, setPage] = useState(0);
  // Fixed when the page opens: saving turns the first time into a later one.
  const [first] = useState(!me.met);
  const { busy, refusal, setRefusal, send } = useSending();
  const change = (p: Partial<Choices>) => {
    setRefusal(null);
    setDraft((d) => ({ ...d, ...p }));
  };
  const inSubject = (id: number, p: Partial<Subject>) => change({ subjects: draft.subjects.map((s) => (s.courseId === id ? { ...s, ...p } : s)) });
  const several = draft.subjects.length > 1;

  const hello = {
    say: fill(SAY.hello, { name: me.firstName }),
    gold: 1,
    body: (
      <div className="grid gap-3.5 leading-relaxed">
        <p>{SAY.day}</p>
        <p>{SAY.stuck}</p>
        <p>{SAY.parents}</p>
        <div className="mt-1.5 flex items-start gap-4 border-t border-(--k-line) pt-5">
          <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line-strong text-content-brand">
            <TalkIcon />
          </span>
          <p>
            <strong className="block font-semibold">{TALK_TO_SOMEONE.title}</strong>
            {SAY.someone}
          </p>
        </div>
      </div>
    ),
  };
  const chapter = {
    say: several ? "Where is your class in each subject?" : SAY.chapter,
    gold: 2,
    body: (
      <div className="grid gap-5">
        {draft.subjects.map((s) => (
          <label key={s.courseId} className="block">
            <span className="mb-2 block font-semibold">{several ? s.subject : `${s.subject} Chapter at School Now`}</span>
            <select
              value={s.chapterId ?? ""}
              onChange={(e) => inSubject(s.courseId, { chapterId: e.target.value ? Number(e.target.value) : null })}
              className="h-12 w-full max-w-(--k-field,28rem) rounded-2xl border border-line-field bg-surface px-4 text-base"
            >
              <option value="">Not Sure Yet</option>
              {s.chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.number}. {c.title}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    ),
  };
  const time = { say: SAY.time, gold: 2, body: <div className="grid gap-6"><DaysField prefs={draft} onChange={change as (p: { days?: number[]; minutes?: number }) => void} /><MinutesField prefs={draft} onChange={change as (p: { days?: number[]; minutes?: number }) => void} /></div> };
  const test = {
    say: SAY.test,
    gold: 2,
    body: (
      <div className="grid gap-5">
        {draft.subjects.map((s) => <TestDay key={s.courseId} label={several ? `${s.subject} Test` : undefined} value={s.testOn} today={me.today} onChange={(testOn) => inSubject(s.courseId, { testOn })} />)}
      </div>
    ),
  };
  // A class with no course yet has no chapter to choose and no test to name.
  const pages = [...(first ? [hello] : []), ...(draft.subjects.length ? [chapter] : []), time, ...(draft.subjects.length ? [test] : [])];
  const current = pages[page]!;
  const last = page === pages.length - 1;
  const [start, end] = goldEnd(current.say, current.gold);
  const climb = climbOf(stepStates(emptyRecord(), me.today));
  const save = async () => {
    const answer = await send(() => call<Choices>("POST", "/api/child/choices", toSend(draft)));
    if (!answer?.ok) return;
    await refresh();
    router.push("/today");
  };

  return (
    <div className="k-stage k-first k-under-top flex-1" style={lightAt(climb)}>
      <div aria-hidden className="k-stage-climb"><Climb climb={climb} where="" /></div>
      <div className="k-row">
        <div className="k-stage-words" aria-live="polite">
          <h1 key={page} className="k-display k-display-meet animate-fade-up">
            {start} <span className="k-goldword">{end}</span>
          </h1>
        </div>
        <div className="k-stage-card k-sheet">
          <div className="k-card-in">
            <p className="mb-5 flex items-center gap-2 text-[0.9375rem] font-semibold text-content-muted">
              {pages.map((p, i) => <span key={p.say} aria-hidden className={cn("h-1.5 w-7 rounded-full", i <= page ? "bg-saffron-400" : "bg-brand-100")} />)}
              <span className="ml-2">{page + 1} of {pages.length}</span>
            </p>
            <div key={page} className="animate-fade-in">{current.body}</div>
            <Refused refusal={refusal} className="mt-5" />
            <div className="mt-7 flex gap-3">
              {page > 0 ? <Button variant="secondary" size="xl" className="px-5" disabled={busy} onClick={() => setPage(page - 1)}>Back</Button> : null}
              <Button size="xl" className="flex-1 px-3" loading={busy} onClick={() => (last ? void save() : setPage(page + 1))}>{last ? (first ? "Finish" : "Save") : "Next"}</Button>
            </div>
          </div>
          {first && page === 0 ? <NotMe /> : null}
        </div>
      </div>
    </div>
  );
}
