"use client";

import { useEffect, useRef, useState } from "react";
import { Lock } from "lucide-react";
import { Says } from "@/components/buddy/Says";
import { TalkIcon } from "@/components/shell/TalkToSomeone";
import { useLine } from "@/components/buddy/useLine";
import { Button } from "@/components/ui/Button";
import { ReadAloud } from "@/components/ui/ReadAloud";
import { STEP_SIZE } from "@/lib/path";
import { isOverZero, markSample, OVER_ZERO_IN_CHECK } from "@/lib/sampleMarking";
import { TALK_TO_SOMEONE } from "@/lib/plain";
import { useHome } from "@/lib/store";
import type { Skill } from "@/lib/types";
import { AnswerInput, isAnswered, NotYetAnAnswer } from "./AnswerInput";
import { Maths } from "./Maths";
import { ReportQuestion } from "./ReportQuestion";

type CheckStep = "check" | "followup";

/** Before a check opens: what is about to happen, and the choice to begin. */
export function CheckDoor({ skill, step }: { skill: Skill; step: CheckStep }) {
  const { openCheckFor, today, withBuddy } = useHome();
  const line = useLine(step === "check" ? "door-check" : "door-followup", `door:${skill.id}:${step}:${today}`, { title: skill.title });
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="font-display text-display-md font-semibold">{step === "check" ? "Show What You Can Do Alone" : "Is It Still There?"}</h1>
      <Says className="mt-6">{line}</Says>
      <ul className="mt-6 grid gap-3 leading-relaxed">
        {["Hints and lessons stay closed until your last answer.", withBuddy ? "The Buddy stays with you, but can’t help with the Maths." : `${TALK_TO_SOMEONE.title} stays open. There is no Maths in it.`, "You get one try at each question, so read it twice.", "There is no timer."].map((line) => (
          <li key={line} className="flex gap-3">
            {line.startsWith(TALK_TO_SOMEONE.title) ? <TalkIcon className="mt-1 h-4 w-4 text-brand-500" /> : <Lock className="mt-1 h-4 w-4 shrink-0 text-brand-500" aria-hidden />}
            {line}
          </li>
        ))}
      </ul>
      <Button variant="accent" size="lg" className="mt-8 w-full sm:w-auto" onClick={() => openCheckFor(skill.id, step)}>
        I’m Ready
      </Button>
    </div>
  );
}

export function CheckRunner({ skill, step }: { skill: Skill; step: CheckStep }) {
  const { recordOf } = useHome();
  const answered = recordOf(skill.id)[step]?.answers ?? [];
  const questions = skill.content!.questions.filter((q) => q.step === step);
  const question = questions.find((q) => !answered.some((a) => a.questionId === q.id));
  if (!question) return null;
  return <CheckQuestion key={question.id} skill={skill} step={step} place={answered.length + 1} question={question} />;
}

function CheckQuestion({ skill, step, place, question }: { skill: Skill; step: CheckStep; place: number; question: NonNullable<Skill["content"]>["questions"][number] }) {
  const { saveAnswer } = useHome();
  const [value, setValue] = useState("");
  const [overZero, setOverZero] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, []);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!isAnswered(question, value)) return;
        if (isOverZero(question, value)) return setOverZero(true);
        saveAnswer(skill.id, step, { questionId: question.id, given: value, right: markSample(question, value).right, tries: 1, helped: false });
      }}
    >
      <div className="flex min-h-11 items-center justify-between gap-3">
        <p className="font-semibold text-content-muted">
          Question {place} of {STEP_SIZE[step]}
        </p>
        <ReadAloud text={[question.prompt, ...(question.choices?.map((c) => c.text) ?? [])].join(". ")} />
      </div>
      <h1 ref={heading} tabIndex={-1} className="mt-2 text-xl font-semibold leading-relaxed outline-hidden sm:text-2xl sm:leading-relaxed">
        <Maths>{question.prompt}</Maths>
      </h1>
      <div className="mt-6">
        <AnswerInput
          question={question}
          value={value}
          onChange={(given) => {
            setValue(given);
            setOverZero(false);
          }}
        />
      </div>
      <NotYetAnAnswer show={overZero} message={OVER_ZERO_IN_CHECK} />
      <Button type="submit" size="lg" disabled={!isAnswered(question, value)} className="mt-7 w-full sm:w-auto">
        Save My Answer
      </Button>
      <p className="mt-4 text-sm text-content-muted">You’ll see how you did after the last question.</p>
      <ReportQuestion questionId={question.id} given={isAnswered(question, value) ? value : null} className="-ml-3 mt-2" />
    </form>
  );
}
