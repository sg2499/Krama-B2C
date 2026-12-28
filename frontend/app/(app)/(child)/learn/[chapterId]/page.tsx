"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { ChapterBand, ChapterCounts } from "@/components/learn/ChapterBand";
import { MiniClimb } from "@/components/path/MiniClimb";
import { StatusTag } from "@/components/StatusTag";
import { ButtonLink } from "@/components/ui/Button";
import { chapterCard, countsIn, halfOf } from "@/lib/learnView";
import { emptyRecord, statusOf, stepStates } from "@/lib/path";
import { CURRENT_SKILL_ID, findChapter, findSkill } from "@/lib/sample/course";
import { useHome } from "@/lib/store";
import { useTodayJob } from "@/lib/useTodayJob";
import { cn } from "@/lib/utils";

const back = (
  <Link href="/learn" className="-ml-1.5 inline-flex min-h-11 items-center gap-1 rounded-full pr-3 font-semibold text-saffron-200 underline-offset-4 hover:underline">
    <ChevronLeft className="h-5 w-5" aria-hidden />
    All Chapters
  </Link>
);

export default function ChapterPage() {
  const { chapterId } = useParams<{ chapterId: string }>();
  const { records, today } = useHome();
  const { job } = useTodayJob();
  const chapter = findChapter(chapterId);
  if (!chapter)
    return (
      <ChapterBand title="We Can’t Find That Chapter" above={back}>
        <p className="leading-relaxed">That link doesn’t match any chapter in your book.</p>
        <ButtonLink href="/learn" size="xl" fullWidth className="mt-5">See All Chapters</ButtonLink>
      </ChapterBand>
    );
  if (chapter.skills.length === 0)
    return (
      <ChapterBand number={chapter.number} title={chapter.title} above={back}>
        <p className="leading-relaxed">This outline has skills for Chapter 2, Fractions, and Chapter 11, Grandmother’s Quilt. Open either one to look around.</p>
        <ButtonLink href="/learn" size="xl" fullWidth className="mt-5">See All Chapters</ButtonLink>
      </ChapterBand>
    );

  const card = chapterCard(chapter, job);
  const elsewhere = findSkill(job.skill.id)!.chapter;
  return (
    <>
      <ChapterBand number={chapter.number} title={chapter.title} above={back} line="Skills build on each other, so the order matters.">
        {card ? (
          <>
            <div className="flex items-end justify-between gap-4">
              <p className="min-w-0">
                <span className="block text-[0.9375rem] text-content-muted">{card.label}</span>
                <strong className="block font-display text-[1.625rem] font-semibold leading-tight tracking-[-0.016em]">{card.heading}</strong>
              </p>
              <MiniClimb states={stepStates(records[card.skill.id] ?? emptyRecord(), today)} />
            </div>
            <p className="mt-3 font-semibold">{card.skill.title}</p>
            <p className="mt-0.5 leading-relaxed text-content-muted">{card.detail}</p>
            <ButtonLink href={card.href} size="xl" fullWidth className="mt-5">{card.action}</ButtonLink>
          </>
        ) : (
          <>
            <ChapterCounts {...countsIn(chapter, records, today)} />
            <p className="mt-5 border-t border-(--k-line) pt-4 leading-relaxed text-content-muted">Your work is in Chapter {elsewhere.number}, {elsewhere.title}, just now.</p>
            <ButtonLink href="/today" size="xl" fullWidth className="mt-4">Go to Today</ButtonLink>
          </>
        )}
      </ChapterBand>
      <section aria-labelledby="skills" className="k-paper">
        <div className="k-edge">
          <h2 id="skills" className="k-paper-title">{chapter.skills.length} Skills, in Order</h2>
          {chapter.skills.some((s) => s.id === CURRENT_SKILL_ID) ? <p className="mt-1.5 text-content-muted">In this outline you join at Equivalent Fractions.</p> : null}
          <ol className="k-skills" style={{ "--k-half": halfOf(chapter.skills.length) } as React.CSSProperties}>
            {chapter.skills.map((skill, index) => {
              const status = statusOf(records[skill.id], today);
              return (
                <li key={skill.id}>
                  <Link href={`/skill/${skill.id}`} className={cn(skill.id === job.skill.id && "k-here")}>
                    <span className="k-skills-number">{index + 1}</span>
                    <span className="min-w-0">{skill.title}</span>
                    {status === "not-started" ? <span className="sr-only">Not Started</span> : <StatusTag status={status} />}
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      </section>
    </>
  );
}
