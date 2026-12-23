"use client";

import { useParams } from "next/navigation";
import { Check } from "lucide-react";
import { Missing } from "@/components/Missing";
import { Staircase } from "@/components/path/Staircase";
import { Back } from "@/components/shell/ChildShell";
import { StatusTag } from "@/components/StatusTag";
import { ButtonLink } from "@/components/ui/Button";
import { STEP_ACTION, STEP_LINE } from "@/lib/copy";
import { formatDayLong } from "@/lib/dates";
import { STEPS, STEP_NAME, statusOf, stepStates } from "@/lib/path";
import { CURRENT_SKILL_ID, findSkill } from "@/lib/sample/course";
import { useHome } from "@/lib/store";
import { cn } from "@/lib/utils";

export default function SkillPage() {
  const { skillId } = useParams<{ skillId: string }>();
  const { recordOf, nextOf, today } = useHome();
  const found = findSkill(skillId);
  if (!found)
    return (
      <Missing title="We Can’t Find That Skill" href="/learn" action="See All Chapters">
        That link doesn’t match any skill in your book.
      </Missing>
    );
  const { skill, chapter } = found;
  const record = recordOf(skill.id);
  const next = nextOf(skill.id);
  const states = stepStates(record, today);

  const action = !skill.content ? null : next.kind === "step" ? (
    <ButtonLink href={`/step/${skill.id}`} variant="accent" size="lg">
      {STEP_ACTION[next.step]}
    </ButtonLink>
  ) : next.kind === "recover" ? (
    <ButtonLink href={`/recovery/${skill.id}`} variant="accent" size="lg">
      Start the Recovery Session
    </ButtonLink>
  ) : (
    <ButtonLink href={`/proof/${skill.id}`} variant={next.kind === "mastered" ? "accent" : "secondary"} size="lg">
      Open the Proof Page
    </ButtonLink>
  );

  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] md:gap-12">
      <div className="min-w-0">
        <Back href={`/learn/${chapter.id}`}>
          Chapter {chapter.number}, {chapter.title}
        </Back>
        <h1 className="mt-1 font-display text-display-md font-semibold md:text-display-lg">{skill.title}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <StatusTag status={statusOf(record, today)} />
          {next.kind === "wait" ? <span className="text-sm text-content-muted">Check Again opens on {formatDayLong(next.opensOn)}.</span> : null}
        </div>
        {skill.content ? <p className="mt-5 max-w-prose text-lg leading-relaxed">{skill.content.lesson.goal}</p> : null}
        <div className="mt-6 flex flex-wrap gap-3">
          {action ?? (
            <div className="rounded-3xl border border-line bg-surface p-5">
              <p className="leading-relaxed text-content-muted">In this outline the questions are loaded for Equivalent Fractions. This skill will work the same way.</p>
              <ButtonLink href={`/skill/${CURRENT_SKILL_ID}`} variant="secondary" className="mt-4">
                Open Equivalent Fractions
              </ButtonLink>
            </div>
          )}
          {skill.content && record.learnedOn ? (
            <ButtonLink href={`/lesson/${skill.id}`} variant="secondary" size="lg">
              Read the Lesson Again
            </ButtonLink>
          ) : null}
        </div>
      </div>
      <div>
        <Staircase states={states} className="mb-4 hidden md:block" />
        <h2 className="sr-only">The Seven Steps</h2>
        <ol className="grid gap-1">
          {STEPS.map((step, index) => {
            const state = states[step];
            const gone = state === "done" || state === "skipped";
            return (
              <li key={step} className={cn("flex gap-3 rounded-2xl p-3", state === "now" && "bg-surface-accent ring-1 ring-saffron-300")}>
                <span
                  className={cn(
                    "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums",
                    gone ? "bg-brand-700 text-white" : state === "now" ? "bg-saffron-400 text-brand-950" : "bg-surface-sunken text-content-subtle",
                  )}
                >
                  {gone ? <Check className="h-4 w-4" aria-label="Done" /> : index + 1}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold">{STEP_NAME[step]}</span>
                  <span className="block text-sm leading-relaxed text-content-muted">{state === "skipped" ? "Not needed. Your practice was solid." : STEP_LINE[step]}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
