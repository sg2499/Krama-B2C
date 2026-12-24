"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Missing } from "@/components/Missing";
import { PageTitle } from "@/components/shell/ChildShell";
import { Back } from "@/components/ui/Back";
import { StatusTag } from "@/components/StatusTag";
import { statusOf } from "@/lib/path";
import { CURRENT_SKILL_ID, findChapter } from "@/lib/sample/course";
import { useHome } from "@/lib/store";

export default function ChapterPage() {
  const { chapterId } = useParams<{ chapterId: string }>();
  const { records, today } = useHome();
  const chapter = findChapter(chapterId);
  if (!chapter)
    return (
      <Missing title="We Can’t Find That Chapter" href="/learn" action="See All Chapters">
        That link doesn’t match any chapter in your book.
      </Missing>
    );
  if (chapter.skills.length === 0)
    return (
      <Missing title={chapter.title} href="/learn" action="See All Chapters">
        This outline has skills for Chapter 2, Fractions, and Chapter 11, Grandmother’s Quilt. Open either one to look around.
      </Missing>
    );
  return (
    <>
      <Back href="/learn">All Chapters</Back>
      <PageTitle title={chapter.title}>Chapter {chapter.number}. Skills build on each other, so the order matters.</PageTitle>
      {chapter.skills.some((s) => s.id === CURRENT_SKILL_ID) ? (
        <p className="-mt-2 mb-6 max-w-prose text-content-muted">In this outline you join at Equivalent Fractions.</p>
      ) : null}
      <ol className="overflow-hidden rounded-3xl border border-line bg-surface">
        {chapter.skills.map((skill, index) => (
          <li key={skill.id} className="border-b border-line last:border-b-0">
            <Link href={`/skill/${skill.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-surface-brand focus-visible:-outline-offset-4 sm:gap-4 sm:px-6">
              <span className="w-6 shrink-0 font-semibold tabular-nums text-content-faint">{index + 1}</span>
              <span className="min-w-0 flex-1 font-semibold">{skill.title}</span>
              <StatusTag status={statusOf(records[skill.id], today)} />
            </Link>
          </li>
        ))}
      </ol>
    </>
  );
}
