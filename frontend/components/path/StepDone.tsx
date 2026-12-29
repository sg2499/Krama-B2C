"use client";

import { Check, X } from "lucide-react";
import { InYourWords, YouSaid } from "@/components/buddy/InYourWords";
import { useLine } from "@/components/buddy/useLine";
import { Button, ButtonLink } from "@/components/ui/Button";
import { STEP_ACTION } from "@/lib/copy";
import { formatDayLong } from "@/lib/dates";
import { countAlone, countRight, isAlone, partDoneToday, STEP_NAME, stepStates } from "@/lib/path";
import type { Moment } from "@/lib/lines";
import { questionById } from "@/lib/sample/course";
import { answerText } from "@/lib/sampleMarking";
import { useHome } from "@/lib/store";
import type { Answer, Skill, SkillRecord, StepKey } from "@/lib/types";
import { cn } from "@/lib/utils";
import { MasteredMoment } from "./MasteredMoment";
import { Maths } from "./Maths";
import { Beside, Room, Said } from "./Room";

/** What a finished step is called, and which of the Buddy's moments it is. Said
 *  as it happened: a child who was shown the answer is not told they did it. */
function endOf(step: StepKey, record: SkillRecord, passed: boolean): { title: string; moment: Moment } {
  if (step === "start") return { title: "Now We Know Where to Begin", moment: `end-start-${Math.min(countRight(record.start), 2)}` as Moment };
  if (step === "learn") return { title: "Lesson Done", moment: "today-part-done" };
  if (step === "practise") {
    const alone = countAlone(record.practise);
    return { title: "Practice Done", moment: alone === record.practise.length ? "end-practise-all" : alone ? "end-practise-some" : "end-practise-none" };
  }
  if (step === "apply") {
    const answer = record.apply[0];
    if (!answer?.right) return { title: "You Saw How It Works", moment: "end-apply-shown" };
    return isAlone(answer) ? { title: "You Used It in Daily Life", moment: "end-apply-alone" } : { title: "You Got There", moment: "end-apply-helped" };
  }
  if (step === "fix") return record.fix[0]?.right ? { title: "That Idea Is Firmer Now", moment: "end-fix-right" } : { title: "We Found the Wobbly Part", moment: "end-fix-shown" };
  if (step === "check") return passed ? { title: "You Did It Alone", moment: "end-check-pass" } : { title: "Not There Yet", moment: "end-check-fail" };
  return passed ? { title: "Mastered", moment: "end-mastered" } : { title: "Not There Yet", moment: "end-followup-fail" };
}

/** The end of a step: what just happened, and the one thing that comes next. */
export function StepDone({ skill, step, onNext }: { skill: Skill; step: StepKey; onNext: () => void }) {
  const { recordOf, nextOf, today, stopForToday } = useHome();
  const record = recordOf(skill.id);
  const next = nextOf(skill.id);
  const check = step === "check" || step === "followup" ? record[step] : undefined;
  const right = check ? countRight(check.answers) : 0;
  const passed = check ? right === check.answers.length : false;

  const { title, moment } = endOf(step, record, passed);
  const line = useLine(moment, `end:${skill.id}:${step}:${check?.finishedOn ?? record.learnedOn ?? today}`, {
    title: skill.title,
    n: check ? right : countAlone(record.practise),
    earlier: skill.content!.earlierSkill,
    date: next.kind === "wait" ? formatDayLong(next.opensOn) : "",
  });
  const mastered = step === "followup" && passed;
  // Today said "then you are done for today": stopping is the main way on here,
  // and carrying on is there for a child who wants to.
  const partDone = partDoneToday(record, today);
  const proud = check ? passed : step === "apply" ? Boolean(record.apply[0]?.right) : step === "fix" ? Boolean(record.fix[0]?.right) : true;

  return (
    <Room
      moment={mastered}
      beside={<Beside mood={proud ? "proud" : "ready"}><Said buddy>{line}</Said></Beside>}
      foot={
        <>
          {check ? (
            <ol className="mb-6 grid gap-3">
              {check.answers.map((answer) => (
                <CheckedAnswer key={answer.questionId} skill={skill} answer={answer} />
              ))}
            </ol>
          ) : null}
          {step === "practise" ? <InYourWords skill={skill} /> : null}
          {check ? <YouSaid skillId={skill.id} step={step} /> : null}
          <div className="flex flex-wrap gap-3">
            {partDone ? (
              <ButtonLink size="xl" href="/today" className="w-full sm:w-auto">
                Done for Today
              </ButtonLink>
            ) : next.kind === "step" ? (
              <Button size="xl" onClick={onNext} className="w-full sm:w-auto">
                {STEP_ACTION[next.step]}
              </Button>
            ) : next.kind === "recover" ? (
              <ButtonLink size="xl" href={`/recovery/${skill.id}`} className="w-full sm:w-auto">
                Start the Recovery Session
              </ButtonLink>
            ) : (
              <ButtonLink size="xl" href={`/proof/${skill.id}`} className="w-full sm:w-auto">
                See the Proof Page
              </ButtonLink>
            )}
            {partDone ? (
              <Button size="xl" variant="secondary" onClick={onNext} className="w-full sm:w-auto">
                Carry On Anyway
              </Button>
            ) : (
              <ButtonLink size="xl" variant="secondary" href="/today" onClick={next.kind === "step" ? stopForToday : undefined} className="w-full sm:w-auto">
                {next.kind === "step" ? "Stop Here for Today" : "Back to Today"}
              </ButtonLink>
            )}
          </div>
          <p className="sr-only" role="status">
            {STEP_NAME[step]} finished.
          </p>
        </>
      }
    >
      {mastered ? <MasteredMoment title={skill.title} states={stepStates(record, today)} /> : <h1 className="k-room-title">{title}</h1>}
    </Room>
  );
}

/** One question of a check, and what the child gave. `plain`: on a sheet that
 *  is white already, with only a line between them. */
export function CheckedAnswer({ skill, answer, working = true, plain = false }: { skill: Skill; answer: Answer; working?: boolean; plain?: boolean }) {
  const question = questionById(skill, answer.questionId);
  if (!question) return null;
  return (
    <li className={plain ? "k-given" : "rounded-3xl border border-line bg-surface p-4 sm:p-5"}>
      <p className="leading-relaxed"><Maths>{question.prompt}</Maths></p>
      <p className="mt-3 flex items-start gap-2.5">
        <span className={cn("k-given-mark mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full print:border print:border-current print:bg-transparent", answer.right ? "bg-jade-600 text-white print:text-jade-700" : "bg-coral-100 text-coral-700")}>
          {answer.right ? <Check className="h-4 w-4" aria-label="Right" /> : <X className="h-4 w-4" aria-label="Not right" />}
        </span>
        <strong className={cn("font-semibold", plain && "text-[1.1875rem] leading-snug")}><Maths>{answerText(question, answer.given)}</Maths></strong>
      </p>
      {working ? <p className={cn("text-content-muted", plain ? "k-given-working" : "mt-2 text-sm leading-relaxed")}><Maths>{question.working}</Maths></p> : null}
    </li>
  );
}
