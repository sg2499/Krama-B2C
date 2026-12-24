"use client";

import Link from "next/link";
import { Says } from "@/components/buddy/Says";
import { useLine } from "@/components/buddy/useLine";
import { TalkIcon } from "@/components/shell/TalkToSomeone";
import { Staircase } from "@/components/path/Staircase";
import { ButtonLink } from "@/components/ui/Button";
import { formatDayLong } from "@/lib/dates";
import { learnerFrom } from "@/lib/memory";
import { emptyRecord, statusOf, stepStates } from "@/lib/path";
import { CURRENT_SKILL_ID, TITLES, UP_NEXT_SKILL_ID, findSkill } from "@/lib/sample/course";
import { CHILD } from "@/lib/sample/family";
import { TALK_TO_SOMEONE } from "@/lib/plain";
import { useHome } from "@/lib/store";
import { testLine, todayJob, todayMoment } from "@/lib/today";

export default function Today() {
  const { today, nextOf, prefs, records, stoppedOn, withBuddy } = useHome();
  const { skill } = findSkill(CURRENT_SKILL_ID)!;
  const next = nextOf(skill.id);
  const job = todayJob({
    today,
    prefs,
    records,
    stoppedOn,
    titles: TITLES,
    current: { id: skill.id, title: skill.title },
    upNext: { id: UP_NEXT_SKILL_ID, title: TITLES[UP_NEXT_SKILL_ID]! },
  });
  const jobSkill = findSkill(job.skill.id)!;
  const checkOpen = job.kind === "check-open";
  const learner = learnerFrom({ records, titles: TITLES, currentId: skill.id, today, prefs });
  const line = useLine(todayMoment(job, next, learner.daysAway), `today:${today}:${job.kind}:${job.heading}`, { title: job.skill.title, done: skill.title, step: learner.step ?? "" });
  const states = stepStates(records[job.skill.id] ?? emptyRecord(), today);
  const mastered = Object.entries(records).filter(([, r]) => statusOf(r, today) === "mastered");

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-8">
      <div className="min-w-0">
        <p className="font-semibold text-content-muted">{formatDayLong(today)}</p>
        <h1 className="mt-1 font-display text-display-md font-semibold md:text-display-lg">Hello, {CHILD.firstName}</h1>

        <Says mood={next.kind === "mastered" || next.kind === "wait" ? "proud" : checkOpen ? "waiting" : "ready"} className="mt-6">
          {line ? <p className="sm:text-lg">{line}</p> : null}
        </Says>

        <section aria-labelledby="job" className="on-ink mt-6 overflow-hidden rounded-4xl bg-brand-gradient text-white shadow-panel">
          <div className="grid gap-6 p-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,17rem)] sm:items-end sm:p-9">
            <div className="flex flex-col items-start">
              <p className="text-content-inverse-muted">
                {job.skill.title}, Chapter {jobSkill.chapter.number}
              </p>
              {/* On a phone the steps sit beside the heading, so that the one
                  button a child needs is on the first screen. */}
              <div className="mt-1.5 flex w-full items-end justify-between gap-3">
                <h2 id="job" className="min-w-0 font-display text-[1.75rem] font-semibold leading-[1.15] tracking-tight sm:text-display-lg">
                  {job.heading}
                </h2>
                <Staircase states={states} onInk className="w-20 shrink-0 sm:hidden" />
              </div>
              <p className="mt-2 max-w-sm leading-relaxed text-content-inverse-muted">{job.detail}</p>
              <ButtonLink href={job.href} variant="accent" size="lg" className="mt-6 w-full sm:w-auto">
                {job.action}
              </ButtonLink>
              {job.more ? (
                <Link href={job.more.href} className="mt-3 inline-flex min-h-11 items-center font-semibold underline decoration-white/40 underline-offset-4 hover:decoration-white">
                  {job.more.label}
                </Link>
              ) : null}
            </div>
            <Staircase states={states} onInk className="hidden sm:block" />
          </div>
        </section>
        <p className="mt-3 text-sm text-content-muted">
          {job.note}
        </p>
      </div>

      <aside className="grid content-start gap-4 lg:pt-28">
        <Link href="/plan" className="rounded-3xl border border-line bg-surface p-5 transition-colors hover:border-brand-300">
          <h2 className="font-display text-lg font-semibold">This Week’s Plan</h2>
          <p className="mt-1 text-sm leading-relaxed text-content-muted">
            {testLine(prefs.testOn, today) ?? "What comes after today, and why."}
          </p>
        </Link>
        {mastered.map(([id]) => (
          <Link key={id} href={`/proof/${id}`} className="rounded-3xl border border-jade-200 bg-jade-50 p-5 transition-colors hover:border-jade-400">
            <h2 className="font-display text-lg font-semibold">{findSkill(id)?.skill.title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-jade-800">Mastered. See the proof.</p>
          </Link>
        ))}
        {/* For every screen where the button is a picture without a word. The
            widest ones have the words on the button itself. */}
        {withBuddy ? null : (
          <Link href="/talk-to-someone" className="inline-flex min-h-11 items-center gap-2 justify-self-start rounded-full pr-3 font-semibold 2xl:hidden text-content-brand underline-offset-4 hover:underline">
            <TalkIcon />
            {TALK_TO_SOMEONE.title}
          </Link>
        )}
      </aside>
    </div>
  );
}
