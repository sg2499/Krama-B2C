"use client";

import Link from "next/link";
import { PageTitle } from "@/components/shell/ChildShell";
import { StatusTag } from "@/components/StatusTag";
import { formatDay } from "@/lib/dates";
import { followUpOpensOn, statusOf, type SkillStatus } from "@/lib/path";
import { CHAPTERS, findSkill } from "@/lib/sample/course";
import { useHome } from "@/lib/store";
import type { SkillRecord } from "@/lib/types";
import { cn } from "@/lib/utils";

const FILL: Record<SkillStatus, string> = {
  "not-started": "bg-surface border-line-strong",
  learning: "bg-brand-300 border-brand-300",
  "not-yet": "bg-coral-300 border-coral-300",
  "proved-once": "bg-jade-300 border-jade-300",
  "ready-again": "bg-saffron-300 border-saffron-300",
  mastered: "bg-jade-600 border-jade-600",
};

function lineFor(status: SkillStatus, record: SkillRecord): string {
  if (status === "mastered") return `Alone, twice. Proved on ${formatDay(record.followup!.finishedOn!)}.`;
  if (status === "proved-once") return `Alone, once. The second check opens on ${formatDay(followUpOpensOn(record)!)}.`;
  if (status === "ready-again") return "The second check is open now.";
  if (status === "not-yet") return record.recoveredOn ? "Your Recovery Session is done. A fresh check comes next." : "A check showed a gap. A Recovery Session comes next.";
  return "You are part of the way up.";
}

export default function ProgressPage() {
  const { records, today } = useHome();
  const begun = Object.entries(records)
    .map(([id, record]) => ({ id, record, status: statusOf(record, today), found: findSkill(id) }))
    .filter((s) => s.found && s.status !== "not-started");
  return (
    <>
      <PageTitle title="Progress">A skill counts only when you have done it alone, twice, about a week apart.</PageTitle>
      <section aria-labelledby="skills">
        <h2 id="skills" className="sr-only">Skills You Have Begun</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {begun.map(({ id, record, status, found }) => (
            <li key={id}>
              <Link href={["mastered", "proved-once", "not-yet", "ready-again"].includes(status) ? `/proof/${id}` : `/skill/${id}`} className="flex h-full flex-col rounded-3xl border border-line bg-surface p-5 hover:border-brand-300">
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-xl font-semibold">{found!.skill.title}</span>
                  <StatusTag status={status} />
                </span>
                <span className="mt-2 leading-relaxed text-content-muted">{lineFor(status, record)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="map" className="mt-12">
        <h2 id="map" className="font-display text-display-sm font-semibold">The Whole Book</h2>
        <p className="mt-1 text-content-muted">One block for every skill, 15 chapters, 225 skills.</p>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {(["mastered", "proved-once", "learning", "not-yet", "not-started"] as const).map((s) => (
            <li key={s} className="flex items-center gap-2">
              <span aria-hidden className={cn("h-4 w-4 rounded-[5px] border", FILL[s])} />
              {{ mastered: "Mastered", "proved-once": "Proved Once", learning: "Learning", "not-yet": "Not There Yet", "not-started": "Not Started" }[s]}
            </li>
          ))}
        </ul>
        <ol className="mt-5 grid gap-x-10 gap-y-2 md:grid-cols-2">
          {CHAPTERS.map((chapter) => {
            const statuses = Array.from({ length: 15 }, (_, i) => statusOf(chapter.skills[i] ? records[chapter.skills[i]!.id] : undefined, today));
            const count = statuses.filter((s) => s === "mastered").length;
            return (
              <li key={chapter.id} className="flex items-center gap-4">
                <Link href={`/learn/${chapter.id}`} className="flex min-h-11 min-w-0 flex-1 items-center text-sm font-semibold underline-offset-4 hover:underline">
                  {chapter.number}. {chapter.title}
                </Link>
                <span role="img" aria-label={`${count} of 15 mastered`} className="grid shrink-0 grid-cols-[repeat(15,minmax(0,1fr))] gap-[3px]">
                  {statuses.map((s, i) => (
                    <span key={i} className={cn("h-3.5 w-2 rounded-[3px] border sm:w-2.5", FILL[s])} />
                  ))}
                </span>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
