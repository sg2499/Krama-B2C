"use client";

import Link from "next/link";
import { PageTitle } from "@/components/shell/ChildShell";
import { statusOf } from "@/lib/path";
import { CHAPTERS, COURSE_NAME } from "@/lib/sample/course";
import { useHome } from "@/lib/store";
import { cn } from "@/lib/utils";

export default function Learn() {
  const { prefs, records, today } = useHome();
  return (
    <>
      <PageTitle title="Learn">{COURSE_NAME}. Each chapter has 15 skills, and each skill has seven steps.</PageTitle>
      <ol className="grid gap-3 sm:grid-cols-2">
        {CHAPTERS.map((chapter) => {
          const here = chapter.id === prefs.chapterId;
          const mastered = chapter.skills.filter((s) => statusOf(records[s.id], today) === "mastered").length;
          const learning = chapter.skills.filter((s) => !["not-started", "mastered"].includes(statusOf(records[s.id], today))).length;
          const words = [mastered ? `${mastered} Mastered` : "", learning ? `${learning} in Progress` : ""].filter(Boolean).join(", ");
          return (
            <li key={chapter.id}>
              <Link
                href={`/learn/${chapter.id}`}
                className={cn(
                  "flex h-full items-center gap-4 rounded-3xl border bg-surface p-4 transition-colors sm:p-5",
                  here ? "border-saffron-400 bg-surface-accent" : "border-line hover:border-brand-300",
                )}
              >
                <span className={cn("w-10 shrink-0 text-center font-display text-3xl font-semibold tabular-nums", here ? "text-saffron-700" : "text-brand-400")}>{chapter.number}</span>
                <span className="min-w-0">
                  <span className="block font-semibold">{chapter.title}</span>
                  <span className="block text-sm text-content-muted">{here ? `Your class is here${words ? `. ${words}` : ""}` : words || "Not Started"}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </>
  );
}
