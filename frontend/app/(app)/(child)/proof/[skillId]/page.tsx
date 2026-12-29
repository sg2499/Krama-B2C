"use client";

import { useParams } from "next/navigation";
import { Lock, Printer } from "lucide-react";
import { HelpClosed } from "@/components/HelpClosed";
import { Missing } from "@/components/Missing";
import { LogoMark } from "@/components/brand/Logo";
import { CheckedAnswer } from "@/components/path/StepDone";
import { StatusTag } from "@/components/StatusTag";
import { Button, ButtonLink } from "@/components/ui/Button";
import { daysBetween, formatDay } from "@/lib/dates";
import { countRight, followUpOpensOn, nextFor, passedCheck, passedFollowUp, statusOf } from "@/lib/path";
import { COURSE_NAME, findSkill } from "@/lib/sample/course";
import { CHILD } from "@/lib/sample/family";
import { useHome } from "@/lib/store";
import type { Answer, Skill } from "@/lib/types";

export default function ProofPage() {
  return (
    <HelpClosed>
      <Proof />
    </HelpClosed>
  );
}

/** The child's own answers, given alone, twice. It shows what happened, also
 *  when what happened is "not yet". */
function Proof() {
  const { skillId } = useParams<{ skillId: string }>();
  const { recordOf, today } = useHome();
  const found = findSkill(skillId);
  const record = recordOf(skillId);
  if (!found || !record.check?.finishedOn)
    return (
      <Missing title="No Proof Here Yet" href={found ? `/skill/${skillId}` : "/progress"} action={found ? "Open the Skill" : "See My Progress"}>
        A Proof Page begins with the first Check Alone. {found ? `${found.skill.title} hasn’t had one yet.` : ""}
      </Missing>
    );

  const { skill, chapter } = found;
  const next = nextFor(record, today);
  const first = record.check;
  const second = record.followup?.finishedOn ? record.followup : undefined;
  const mastered = passedCheck(record) && passedFollowUp(record);
  const gap = second ? daysBetween(first.finishedOn!, second.finishedOn!) : 0;
  const name = CHILD.firstName;

  return (
    <div className="mx-auto max-w-3xl">
      <article className="overflow-hidden rounded-4xl border border-line bg-surface shadow-card print:border-0 print:shadow-none">
        <header className="border-b border-line p-6 sm:p-10">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-display-md font-semibold sm:text-display-lg">{skill.title}</h1>
              <p className="mt-1.5 text-content-muted">
                {COURSE_NAME}, Chapter {chapter.number}
              </p>
            </div>
            <LogoMark className="h-12 w-12 shrink-0 sm:h-14 sm:w-14" />
          </div>
          <p className="mt-6 max-w-prose text-lg leading-relaxed">
            {mastered
              ? `${name} can do this alone: proved on ${formatDay(first.finishedOn!)}, and again ${gap} days later, on different questions.`
              : next.kind === "wait"
                ? `${name} did this alone once, on ${formatDay(first.finishedOn!)}. It counts as Mastered only after a second check, which opens on ${formatDay(next.opensOn)}.`
                : next.kind === "step"
                  ? `${name} did this alone once. The second check is open now.`
                  : second && passedCheck(record)
                    ? `${name} did this alone on ${formatDay(first.finishedOn!)}, but it had faded by ${formatDay(second.finishedOn!)}. It isn’t Mastered, and the plan brings it back.`
                    : `${name} can’t do this alone yet. The answers below show where it slipped, and the plan goes back to it.`}
          </p>
          <StatusTag status={statusOf(record, today)} className="mt-4" />
        </header>

        <ol className="grid">
          <Moment title={`Where ${name} Started`} date={record.start[0]?.on} note={`Starting Check, before any lesson: ${countRight(record.start)} of ${record.start.length} right.`} />
          <Moment title="Alone, the First Time" date={first.finishedOn} locked skill={skill} answers={first.answers} />
          {second ? (
            <Moment title={`Alone Again, ${gap} Days Later`} date={second.finishedOn} locked skill={skill} answers={second.answers} />
          ) : passedCheck(record) ? (
            <Moment title="Alone Again" note={`Two new questions open on ${formatDay(followUpOpensOn(record)!)}. This part stays empty until then.`} />
          ) : null}
        </ol>

        <footer className="border-t border-line bg-surface-muted px-6 py-6 text-sm leading-relaxed text-content-muted sm:px-10">
          <p>Marked by Krama’s fixed rules, not by AI. The help lock is set by Krama, not by the child.</p>
          <p className="mt-1">Questions approved by: the expert’s name appears here after the course is signed off.</p>
        </footer>
      </article>
      <div className="no-print mt-6 flex flex-wrap gap-3">
        {next.kind === "recover" ? (
          <ButtonLink href={`/recovery/${skill.id}`} variant="accent">Start the Recovery Session</ButtonLink>
        ) : null}
        <Button variant="secondary" leadingIcon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
          Print or Save as PDF
        </Button>
        <ButtonLink href="/progress" variant="ghost">Back to Progress</ButtonLink>
      </div>
    </div>
  );
}

function Moment({ title, date, note, locked = false, skill, answers }: { title: string; date?: string; note?: string; locked?: boolean; skill?: Skill; answers?: Answer[] }) {
  return (
    <li className="border-b border-line p-6 last:border-b-0 sm:p-10 sm:py-8">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-xl font-semibold sm:text-2xl">{title}</h2>
        {date ? <p className="font-semibold tabular-nums text-content-muted">{formatDay(date)}</p> : null}
      </div>
      {note ? <p className="mt-2 leading-relaxed text-content-muted">{note}</p> : null}
      {locked ? (
        <p className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-content-brand">
          <Lock className="h-4 w-4" aria-hidden />
          No help on the questions. One try each.
        </p>
      ) : null}
      {skill && answers ? (
        <ol className="mt-4 grid gap-3">
          {answers.map((a) => (
            <CheckedAnswer key={a.questionId} skill={skill} answer={a} working={!a.right} />
          ))}
        </ol>
      ) : null}
    </li>
  );
}
