"use client";

import { useParams } from "next/navigation";
import { Lock, Printer } from "lucide-react";
import { HelpClosed } from "@/components/HelpClosed";
import { LogoMark } from "@/components/brand/Logo";
import { ChapterBand } from "@/components/learn/ChapterBand";
import { CheckedAnswer } from "@/components/path/StepDone";
import { StatusTag } from "@/components/StatusTag";
import { Back } from "@/components/ui/Back";
import { Button, ButtonLink } from "@/components/ui/Button";
import { formatDay } from "@/lib/dates";
import { countRight, nextFor } from "@/lib/path";
import { MOST_BEADS, proofOf } from "@/lib/proofView";
import { COURSE_NAME, findSkill } from "@/lib/sample/course";
import { CHILD } from "@/lib/sample/family";
import { useHome } from "@/lib/store";
import type { Answer, Skill } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function ProofPage() {
  return (
    <HelpClosed>
      <Proof />
    </HelpClosed>
  );
}

/** The last two steps of the climb, opened: on each one the child's own answers,
 *  given alone. It shows what happened, also when what happened is "not yet".
 *  The printed page is this same page in plain black on white (look.css), so the
 *  two can never say different things. */
function Proof() {
  const { skillId } = useParams<{ skillId: string }>();
  const { recordOf, today } = useHome();
  const found = findSkill(skillId);
  const record = recordOf(skillId);
  const name = CHILD.firstName;
  const view = found ? proofOf(record, today, name) : null;
  if (!found || !view)
    return (
      <ChapterBand title="No Proof Here Yet">
        <p className="leading-relaxed">A Proof Page begins with the first Check Alone. {found ? `${found.skill.title} hasn’t had one yet.` : ""}</p>
        <ButtonLink href={found ? `/skill/${skillId}` : "/progress"} size="xl" fullWidth className="mt-5">
          {found ? "Open the Skill" : "See My Progress"}
        </ButtonLink>
      </ChapterBand>
    );

  const { skill, chapter } = found;
  const { second } = view;
  return (
    <section className="k-night k-under-top k-shown">
      <div className="k-row">
        <div className="on-ink k-shown-words">
          <p className="k-print-only k-shown-brand">
            <LogoMark className="h-9 w-9" />
            Krama Home
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="no-print">
              <Back onNight href="/progress">Back to Progress</Back>
            </span>
            <StatusTag onNight status={view.status} className="print:bg-transparent print:px-0 print:text-base" />
          </div>
          <h1 className={cn("k-shown-title", skill.title.length > 24 && "k-shown-title-long")}>{skill.title}</h1>
          <p className="k-night-soft mt-2">
            {COURSE_NAME}, Chapter {chapter.number}
          </p>
          <p className="k-lead k-shown-line">{view.line}</p>
          <div className="k-shown-start">
            <h2>Where {name} Started</h2>
            {record.start[0] ? <p className="k-shown-date">{formatDay(record.start[0].on)}</p> : null}
            <p className="k-night-soft">
              Starting Check, before any lesson: {countRight(record.start)} of {record.start.length} right.
            </p>
          </div>
          <div className="no-print k-shown-ways">
            {nextFor(record, today).kind === "recover" ? (
              <ButtonLink href={`/recovery/${skill.id}`} variant="gold" size="xl">Start the Recovery Session</ButtonLink>
            ) : null}
            <Button variant="quiet" size="xl" leadingIcon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
              Print or Save as PDF
            </Button>
          </div>
        </div>

        <div className={cn("k-days", !second && "k-days-one")}>
          <Checked title="Alone, the First Time" date={record.check!.finishedOn!} skill={skill} answers={record.check!.answers} passed={view.firstPassed} light={view.light === "first"} last={!second} />
          {view.beads === null ? null : <Beads days={view.beads} />}
          {second?.kind === "done" ? (
            <Checked title={second.title} date={record.followup!.finishedOn!} skill={skill} answers={record.followup!.answers} passed={second.passed} light={view.light === "second"} last higher />
          ) : second ? (
            <section className="k-day k-day-empty k-day-higher">
              <h2 className="k-day-title">Alone Again</h2>
              <p className="mt-3 leading-relaxed">{second.line}</p>
              <span aria-hidden className="k-day-end" />
            </section>
          ) : null}
        </div>

        <footer className="k-shown-note">
          <p>Marked by Krama’s fixed rules, not by AI. The help lock is set by Krama, not by the child.</p>
          <p>Questions approved by: the expert’s name appears here after the course is signed off.</p>
        </footer>
      </div>
    </section>
  );
}

/** The days between the two checks, one bead for each. The words beside them say
 *  how many, so they are only a picture. */
function Beads({ days }: { days: number }) {
  if (days < 1) return null;
  if (days > MOST_BEADS) return <div aria-hidden className="no-print k-beads k-beads-many" />;
  return (
    <div aria-hidden className="no-print k-beads">
      {Array.from({ length: days }, (_, i) => (
        <i key={i} style={{ "--at": (i + 1) / (days + 1) } as React.CSSProperties} />
      ))}
    </div>
  );
}

function Checked({ title, date, skill, answers, passed, light, last = false, higher = false }: { title: string; date: string; skill: Skill; answers: Answer[]; passed: boolean; light: boolean; last?: boolean; higher?: boolean }) {
  return (
    <section className={cn("k-day", !passed && "k-day-slipped", higher && "k-day-higher")}>
      {light ? <span aria-hidden className="no-print k-ball" /> : null}
      <p className="k-day-date">{formatDay(date)}</p>
      <h2 className="k-day-title">{title}</h2>
      <p className="k-day-lock">
        <Lock className="h-4 w-4 shrink-0" aria-hidden />
        No help on the questions. One&nbsp;try&nbsp;each.
      </p>
      <ol className="k-day-answers">
        {answers.map((a) => (
          <CheckedAnswer key={a.questionId} plain skill={skill} answer={a} working={!a.right} />
        ))}
      </ol>
      {last ? <span aria-hidden className="k-day-end" /> : null}
    </section>
  );
}
