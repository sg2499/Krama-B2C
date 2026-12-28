"use client";

import Link from "next/link";
import { ChapterBand, ChapterCounts } from "@/components/learn/ChapterBand";
import { MiniClimb } from "@/components/path/MiniClimb";
import { ButtonLink } from "@/components/ui/Button";
import { countWords, countsIn, leadOf } from "@/lib/learnView";
import { emptyRecord, stepStates } from "@/lib/path";
import { CHAPTERS, SUBJECT_NAME } from "@/lib/sample/course";
import { useHome } from "@/lib/store";
import { useTodayJob } from "@/lib/useTodayJob";
import { cn } from "@/lib/utils";

export default function Learn() {
  const { prefs, records, today } = useHome();
  const { job } = useTodayJob();
  const { chapter, where, skill, label } = leadOf({ job, classChapterId: prefs.chapterId, records, today });
  return (
    <>
      <ChapterBand number={chapter.number} title={chapter.title} line={where} above={<p className="k-band-above">{SUBJECT_NAME}<span className="sr-only">, Chapter {chapter.number}</span></p>}>
        <ChapterCounts {...countsIn(chapter, records, today)} />
        <div className="mt-5 flex items-end justify-between gap-4 border-t border-(--k-line) pt-4">
          <p className="min-w-0">
            <span className="block text-[0.9375rem] text-content-muted">{label}</span>
            <strong className="block text-lg font-semibold leading-snug">{skill.title}</strong>
          </p>
          <MiniClimb states={stepStates(records[skill.id] ?? emptyRecord(), today)} />
        </div>
        <ButtonLink href={`/learn/${chapter.id}`} size="xl" fullWidth className="mt-5">Open the Chapter</ButtonLink>
      </ChapterBand>
      <section aria-labelledby="all" className="k-paper">
        <div className="k-edge">
          <h2 id="all" className="k-paper-title">All Chapters</h2>
          <ol className="k-chapters">
            {CHAPTERS.map((c) => {
              const here = c.id === prefs.chapterId;
              const words = [here ? "Your class is here" : "", countWords(countsIn(c, records, today))].filter(Boolean).join(". ");
              return (
                <li key={c.id}>
                  <Link href={`/learn/${c.id}`} className={cn(here && "k-here")}>
                    <span className="k-chapters-number">{c.number}</span>
                    <span className="min-w-0">
                      <span className="k-chapters-name">{c.title}</span>
                      {words ? <span className="block text-[0.9375rem] font-medium text-content-muted">{words}</span> : null}
                    </span>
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
