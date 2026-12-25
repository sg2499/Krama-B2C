"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, X } from "lucide-react";
import { INVENTED_CHAPTERS, chapterSetting, missing, questionsNeeded, realChapters, type Facts } from "@/lib/control/course";
import { mostDisputed, mostMissed } from "@/lib/control/insights";
import { FIXED_RULES, PATH_SETTINGS, practiceNow } from "@/lib/control/settings";
import { formatDay } from "@/lib/dates";
import { COURSE_NAME } from "@/lib/sample/course";
import { cn } from "@/lib/utils";
import { useControl } from "./ControlStore";
import { DoneNote, Empty, Head, panel, Section, type Done } from "./Parts";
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
          <dt className="relative text-sm text-content-muted">
            {ok ? <Check className="absolute -left-6.5 top-0.5 h-4 w-4 text-jade-700" aria-hidden /> : <X className="absolute -left-6.5 top-0.5 h-4 w-4 text-coral-700" aria-hidden />}
            {name}
          </dt>
          <dd className="font-semibold tabular-nums">{value}</dd>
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
    <>
      <Head title="Courses">A chapter opens to children only when all three are true: its questions are approved, the academic reviewer has signed it off on a date, and every skill has enough questions.</Head>
      <DoneNote done={done} onUndone={setDone} />
      <Section title={COURSE_NAME} className="mt-0">
        <p className="mb-4 max-w-prose leading-relaxed text-content-muted">None of these {chapters.length} chapters can be opened yet. What is loaded is a draft for this outline. Enough means {questionsNeeded(practice)} different questions in a skill: every step once, and two more for a fresh check.</p>
        <ul className="grid gap-4">
          {loaded.map((c) => (
            <li key={c.id} className={cn(panel, "p-5")}>
              <h3 className="font-semibold">{c.name}</h3>
              <div className="mt-3"><ThreeFacts facts={c.facts} /></div>
              <p className="mt-4 border-t border-ink-200 pt-3 leading-relaxed"><strong className="font-semibold">Closed.</strong> Missing: {missing(c.facts).join("; ")}.</p>
            </li>
          ))}
        </ul>
        <div className={cn(panel, "mt-4 p-5")}>
          <h3 className="font-semibold">Nothing Loaded Yet</h3>
          <ul className="mt-2 grid gap-x-6 gap-y-1 leading-relaxed text-content-muted sm:grid-cols-2">{empty.map((c) => <li key={c.id}>{c.name}</li>)}</ul>
        </div>
      </Section>
      <Section title="Two Invented Chapters">
        <p className="mb-4 max-w-prose leading-relaxed text-content-muted">These show how opening works. They are not part of any course, and no child will ever see them.</p>
        <div className="grid gap-4">
          {INVENTED_CHAPTERS.map((c) => (
            <SettingCard key={c.id} setting={chapterSetting(c)} onDone={setDone}>
              <div className="mt-4 border-t border-ink-200 pt-4"><ThreeFacts facts={c.facts} /></div>
            </SettingCard>
          ))}
        </div>
      </Section>
    </>
  );
}

// ------------------------------------------------------------------- the path
export function ThePath() {
  const [done, setDone] = useState<Done>(null);
  return (
    <>
      <Head title="The Path">How a child moves through a skill. Some of it is a promise to parents, and some of it Krama may change.</Head>
      <DoneNote done={done} onUndone={setDone} />
      <Section title="Fixed" className="mt-0">
        <p className="mb-4 max-w-prose leading-relaxed text-content-muted">These can’t be changed here. The public pages promise them, and every Proof Page rests on them.</p>
        <Settled rows={FIXED_RULES} />
      </Section>
      <Section title="May Be Changed">
        <NotFollowedYet />
        <div className="grid gap-4">{PATH_SETTINGS.map((s) => <SettingCard key={s.id} setting={s} onDone={setDone} />)}</div>
      </Section>
    </>
  );
}

// ------------------------------------------------------------------- insights
export function Insights() {
  const { view } = useControl();
  const missed = mostMissed(view.families);
  const disputed = mostDisputed(view.disputes);
  const children = (n: number) => `${n} ${n === 1 ? "child" : "children"}`;
  return (
    <>
      <Head title="Insights">Where the course, not the child, may need work. No child is named here.</Head>
      <Section title="Skills Children Miss Most" className="mt-0">
        {missed.length ? (
          <>
            <ol className={cn(panel, "overflow-hidden")}>
              {missed.map((m) => (
                <li key={m.skillId} className="flex items-baseline justify-between gap-4 border-b border-ink-200 px-5 py-3.5 leading-relaxed last:border-b-0">
                  <span className="font-semibold">{m.title}</span>
                  <span className="shrink-0 text-right tabular-nums">{m.missed} of {m.tried} missed it</span>
                </li>
              ))}
            </ol>
            <p className="mt-3 max-w-prose leading-relaxed text-content-muted">Counted on each child’s first check alone. With so few children it is a hint, not a finding.</p>
          </>
        ) : <Empty>No check has been missed yet.</Empty>}
      </Section>
      <Section title="Questions Most Often Disputed">
        {disputed.length ? (
          <ol className={cn(panel, "overflow-hidden")}>
            {disputed.map((d) => (
              <li key={d.questionId} className="border-b border-ink-200 last:border-b-0">
                <Link href={`/control/review/questions#${d.key}`} className="flex items-center gap-4 px-5 py-3.5 leading-relaxed hover:bg-surface-brand focus-visible:-outline-offset-4">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-content-muted">{d.skill}</span>
                    <span className="line-clamp-2 font-semibold">{d.prompt}</span>
                    <span className="mt-0.5 block">Disputed by {children(d.children)}. {d.waiting ? `${d.waiting} waiting for us.` : "All settled."}</span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-content-faint" aria-hidden />
                </Link>
              </li>
            ))}
          </ol>
        ) : <Empty>No question has been disputed yet.</Empty>}
      </Section>
      <Section title="Waiting for Our Lawyer">
        <Settled rows={[
          { name: "Where Children Stop", line: "Which step children leave and don’t come back to. Counting it may be tracking a child.", tag: "Not Counted" },
          { name: "Sunday Pages Opened", line: "How many parents open the Sunday Page. Counting it may be tracking a parent.", tag: "Not Counted" },
        ]} />
      </Section>
    </>
  );
}
