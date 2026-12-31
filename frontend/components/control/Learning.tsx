"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, X } from "lucide-react";
import { INVENTED_CHAPTERS, chapterSetting, missing, questionsNeeded, realChapters, type Facts } from "@/lib/control/course";
import { mostDisputed, mostMissed } from "@/lib/control/insights";
import { FIXED_RULES, PATH_SETTINGS, practiceNow } from "@/lib/control/settings";
import { formatDay } from "@/lib/dates";
import { COURSE_NAME } from "@/lib/sample/course";
import { useControl } from "./ControlStore";
import { Beside, DoneNote, Empty, Part, Pips, Wide, type Done } from "./Parts";
import { NotFollowedYet, SettingCard, Settled } from "./Settings";

// -------------------------------------------------------------------- courses
/** Three facts, kept apart: one can never stand in for another. */
function ThreeFacts({ facts }: { facts: Facts }) {
  const rows = [
    { name: "Questions Approved", value: facts.approved.of ? `${facts.approved.done} of ${facts.approved.of}` : "None loaded", ok: facts.approved.of > 0 && facts.approved.done === facts.approved.of },
    { name: "Signed Off", value: facts.signedOffOn ? formatDay(facts.signedOffOn) : "Not yet", ok: facts.signedOffOn !== null },
    { name: "Skills With Enough Questions", value: facts.skills.of ? `${facts.skills.done} of ${facts.skills.of}` : "None loaded", ok: facts.skills.of > 0 && facts.skills.done === facts.skills.of },
  ];
  return (
    <dl className="grid gap-x-5 gap-y-2 sm:grid-cols-3">
      {rows.map(({ name, value, ok }) => (
        <div key={name} className="pl-6.5 leading-snug">
          <dt className="kc-who relative">
            {ok ? <Check className="absolute -left-6.5 top-0.5 h-4 w-4 text-jade-700" aria-hidden /> : <X className="absolute -left-6.5 top-0.5 h-4 w-4 text-coral-700" aria-hidden />}
            {name}
          </dt>
          <dd className="font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Courses() {
  const { control } = useControl();
  const [done, setDone] = useState<Done>(null);
  const practice = practiceNow(control);
  const chapters = realChapters(practice);
  const loaded = chapters.filter((c) => c.facts.approved.of > 0);
  const empty = chapters.filter((c) => c.facts.approved.of === 0);
  return (
    <Wide title="Courses" lead="A chapter opens to children only when all three are true: its questions are approved, the academic reviewer has signed it off on a date, and every skill has enough questions." notes={done ? <DoneNote done={done} onUndone={setDone} /> : null}>
      <Part title={COURSE_NAME} line={`None of these ${chapters.length} chapters can be opened yet. What is loaded is a draft for this outline. Enough means ${questionsNeeded(practice)} different questions in a skill: every step once, and two more for a fresh check.`}>
        <ul className="mt-4">
          {loaded.map((c) => (
            <li key={c.id} className="border-t border-line py-5">
              <h3 className="text-[1.0625rem] font-bold">{c.name}</h3>
              <div className="mt-3"><ThreeFacts facts={c.facts} /></div>
              <p className="mt-3 leading-normal"><strong className="font-bold">Closed.</strong> Missing: {missing(c.facts).join("; ")}.</p>
            </li>
          ))}
        </ul>
        <div className="border-t border-line pt-5">
          <h3 className="text-[1.0625rem] font-bold">Nothing Loaded Yet</h3>
          <ul className="kc-soft mt-2 grid gap-x-6 gap-y-1 leading-normal sm:grid-cols-2 xl:grid-cols-3">{empty.map((c) => <li key={c.id}>{c.name}</li>)}</ul>
        </div>
      </Part>
      <Part title="Two Invented Chapters" line="These show how opening works. They are not part of any course, and no child will ever see them.">
        <div className="kc-settings mt-2">
          {INVENTED_CHAPTERS.map((c) => (
            <SettingCard key={c.id} setting={chapterSetting(c)} onDone={setDone}>
              <div className="mt-3"><ThreeFacts facts={c.facts} /></div>
            </SettingCard>
          ))}
        </div>
      </Part>
    </Wide>
  );
}

// ------------------------------------------------------------------- the path
export function ThePath() {
  const [done, setDone] = useState<Done>(null);
  return (
    <Beside
      title="The Path"
      lead="How a child moves through a skill. Some of it is a promise to parents, and some of it Krama may change."
      notes={done ? <DoneNote done={done} onUndone={setDone} /> : null}
      side={
        <>
          <h2 className="kc-h2 mt-7">Fixed</h2>
          <p className="kc-lead">These can’t be changed here. The public pages promise them, and every Proof Page rests on them.</p>
          <dl className="kc-fixed">{FIXED_RULES.map(({ name, line }) => <div key={name}><dt>{name}</dt><dd>{line}</dd></div>)}</dl>
        </>
      }
    >
      <Part title="May Be Changed">
        <NotFollowedYet />
        <div className="kc-settings mt-1">{PATH_SETTINGS.map((s) => <SettingCard key={s.id} setting={s} onDone={setDone} />)}</div>
      </Part>
    </Beside>
  );
}

// ------------------------------------------------------------------- insights
export function Insights() {
  const { view } = useControl();
  const missed = mostMissed(view.families);
  const disputed = mostDisputed(view.disputes);
  const children = (n: number) => `${n} ${n === 1 ? "child" : "children"}`;
  return (
    <Wide title="Insights" lead="Where the course, not the child, may need work. No child is named here.">
      <div className="kc-halves">
        <Part title="Skills Children Miss Most" line={missed.length ? "Counted on each child’s first check alone. With so few children it is a hint, not a finding." : null}>
          {missed.length ? (
            <ol className="mt-3">
              {missed.map((m) => (
                <li key={m.skillId} className="border-t border-line py-3 leading-normal">
                  <p className="flex flex-wrap items-baseline justify-between gap-x-4 font-bold"><span>{m.title}</span><span className="tabular-nums">{m.missed} of {m.tried} missed it</span></p>
                  <div className="mt-2"><Pips done={m.missed} of={m.tried} missed /></div>
                </li>
              ))}
            </ol>
          ) : <Empty>No check has been missed yet.</Empty>}
        </Part>
        <Part title="Questions Most Often Disputed">
          {disputed.length ? (
            <ol className="mt-3">
              {disputed.map((d) => (
                <li key={d.questionId} className="border-t border-line">
                  <Link href={`/control/review/questions#${d.key}`} className="flex items-center gap-4 py-3 leading-normal hover:bg-surface-brand focus-visible:-outline-offset-4">
                    <span className="min-w-0 flex-1">
                      <span className="kc-who block">{d.skill}</span>
                      <span className="line-clamp-2 font-bold">{d.prompt}</span>
                      <span className="mt-0.5 block">Disputed by {children(d.children)}. {d.waiting ? `${d.waiting} waiting for us.` : "All settled."}</span>
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-content-brand" aria-hidden />
                  </Link>
                </li>
              ))}
            </ol>
          ) : <Empty>No question has been disputed yet.</Empty>}
        </Part>
      </div>
      <Part title="Waiting for Our Lawyer">
        <Settled rows={[
          { name: "Where Children Stop", line: "Which step children leave and don’t come back to. Counting it may be tracking a child.", tag: "Not Counted" },
          { name: "Sunday Pages Opened", line: "How many parents open the Sunday Page. Counting it may be tracking a parent.", tag: "Not Counted" },
        ]} />
      </Part>
    </Wide>
  );
}
