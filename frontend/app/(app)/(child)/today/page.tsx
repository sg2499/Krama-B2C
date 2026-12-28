"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { BuddyFace } from "@/components/brand/Buddy";
import { useLine } from "@/components/buddy/useLine";
import { TalkIcon } from "@/components/shell/TalkToSomeone";
import { Climb, lightAt } from "@/components/path/Climb";
import { ButtonLink } from "@/components/ui/Button";
import { climbOf } from "@/lib/climb";
import { formatDayLong } from "@/lib/dates";
import { learnerFrom } from "@/lib/memory";
import { emptyRecord, statusOf, stepStates } from "@/lib/path";
import { COMING_SKILL_IDS, CURRENT_SKILL_ID, SUBJECT_NAME, TITLES, UP_NEXT_SKILL_ID, findSkill } from "@/lib/sample/course";
import { CHILD } from "@/lib/sample/family";
import { TALK_TO_SOMEONE } from "@/lib/plain";
import { useHome } from "@/lib/store";
import { testLine, todayJob, todayMoment } from "@/lib/today";
import { headingParts, weekRows, whereNow } from "@/lib/todayView";
import { cn } from "@/lib/utils";
import { planWeek } from "@/lib/week";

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

  const climb = climbOf(states);
  const [plain, gold] = headingParts(job);
  const week = weekRows(
    planWeek({ today, prefs, current: { id: skill.id, title: skill.title }, upNext: COMING_SKILL_IDS.map((id) => ({ id, title: TITLES[id]! })), records, titles: TITLES, stopped: stoppedOn === today }),
    job.skill.title,
    today,
  );
  const test = testLine(prefs.testOn, today);

  return (
    <div className="k-night k-stage k-under-top" style={lightAt(climb)}>
      <div className="k-stage-climb"><Climb climb={climb} where={whereNow(job)} /></div>
      <div className="k-row">
        <div className="on-ink k-stage-words">
          <p className="font-semibold text-saffron-200">Hello, {CHILD.firstName}</p>
          <h1 className={cn("k-display mt-1.5", `${plain} ${gold}`.length > 16 && "k-display-long")}>
            {plain} <span className="k-goldword">{gold}</span>
          </h1>
        </div>

        {/* A phone's bottom bar lies over the end of the page. */}
        <div className="k-stage-card k-sheet pb-20 md:pb-0">
          <section aria-labelledby="job" className="k-card-in">
            <p className="flex flex-wrap justify-between gap-x-4 text-[0.9375rem] text-content-muted">
              <span>{SUBJECT_NAME}, Chapter {jobSkill.chapter.number}</span>
              <span>{formatDayLong(today)}</span>
            </p>
            <h2 id="job" className="mt-0.5 font-display text-[1.875rem] font-semibold leading-[1.15] tracking-[-0.02em]">{job.skill.title}</h2>
            <p className="mt-1.5 leading-relaxed text-content-muted">{job.detail}</p>
            {line && withBuddy ? (
              <div className="mt-4 flex items-center gap-4">
                <BuddyFace mood={next.kind === "mastered" || next.kind === "wait" ? "proud" : checkOpen ? "waiting" : "ready"} className="h-13 w-13" />
                <p className="min-w-0 leading-normal"><span className="sr-only">Krama Buddy says: </span>{line}</p>
              </div>
            ) : line ? (
              <p className="mt-4 leading-normal">{line}</p>
            ) : null}
            <ButtonLink href={job.href} size="xl" fullWidth className="mt-5">
              {job.action}
            </ButtonLink>
            {job.more ? (
              <Link href={job.more.href} className="mt-2 flex min-h-11 items-center justify-center font-semibold text-content-brand underline underline-offset-4">
                {job.more.label}
              </Link>
            ) : null}
            <p className="mt-3 text-[0.9375rem] leading-normal text-content-muted">{job.note}</p>
          </section>

          <section aria-labelledby="week" className="k-card-foot">
            <div className="flex flex-wrap items-center justify-between gap-x-4">
              <h2 id="week" className="font-display text-xl font-semibold">Your Week</h2>
              <Link href="/plan" className="inline-flex min-h-11 items-center font-semibold text-content-brand underline decoration-saffron-400 decoration-2 underline-offset-[6px]">See the Plan</Link>
            </div>
            {test ? <p className="font-semibold text-content-brand">{test}</p> : null}
            <ul className="k-week">
              {week.map(({ day, what, now }) => (
                <li key={day}>
                  <i aria-hidden className={cn("k-pip", now && "k-pip-now")} />
                  <span className={cn(now && "font-bold")}>{day}</span>
                  <span className={cn("text-right leading-snug", now ? "font-bold text-content-brand" : "text-content-muted")}>{what}</span>
                </li>
              ))}
            </ul>
          </section>

          {mastered.map(([id]) => (
            <Link key={id} href={`/proof/${id}`} className="flex min-h-14 items-center gap-3.5 border-t border-jade-200 bg-jade-50 px-6 py-3 hover:bg-jade-100 md:px-9">
              <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-jade-600 text-white"><Check className="h-4 w-4" /></span>
              <span className="min-w-0 flex-1 leading-snug"><strong className="font-semibold">{findSkill(id)?.skill.title}</strong> is Mastered</span>
              <span className="shrink-0 font-semibold text-content-brand underline underline-offset-4">See the Proof</span>
            </Link>
          ))}
          {/* For every screen where the button is a picture without a word. The
              widest ones have the words on the button itself. */}
          {withBuddy ? null : (
            <Link href="/talk-to-someone" className="flex min-h-14 items-center gap-2 border-t border-(--k-line) px-6 font-semibold text-content-brand underline-offset-4 hover:underline md:px-9 min-[110rem]:hidden">
              <TalkIcon />
              {TALK_TO_SOMEONE.title}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
