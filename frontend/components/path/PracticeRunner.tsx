"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { useLine } from "@/components/buddy/useLine";
import { Button } from "@/components/ui/Button";
import { ReadAloud } from "@/components/ui/ReadAloud";
import { answerText, isOverZero, markSample, type Mark } from "@/lib/sampleMarking";
import type { Moment } from "@/lib/lines";
import { aloneStreak } from "@/lib/memory";
import { QUIET_MINUTES } from "@/lib/path";
import { useHome } from "@/lib/store";
import type { Question, Skill, StepKey } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AnswerInput, isAnswered, NotYetAnAnswer } from "./AnswerInput";
import { Maths } from "./Maths";
import { ReportQuestion } from "./ReportQuestion";
import { ANSWER_BUTTON, Beside, Room, Said, StepLine } from "./Room";

type OpenStep = Extract<StepKey, "start" | "practise" | "apply" | "fix">;

/** How much help has been opened on this question, in the order it opens:
 *  the approved hint, then one short question, then the working. With the Buddy
 *  or without, it is the same question, written and approved by people. */
type Help = "none" | "hint" | "smaller" | "working";

export function PracticeRunner({ skill, step, onDone }: { skill: Skill; step: OpenStep; onDone: () => void }) {
  const { recordOf } = useHome();
  const questions = skill.content!.questions.filter((q) => q.step === step);
  // Where this child stopped, fixed when the step opens, so saving an answer
  // does not turn the page before they have read what happened.
  const [index, setIndex] = useState(() => Math.min(recordOf(skill.id)[step].length, questions.length - 1));
  const question = questions[index]!;
  return (
    <QuestionPage
      key={question.id}
      skill={skill}
      step={step}
      question={question}
      place={`Question ${index + 1} of ${questions.length}`}
      last={index === questions.length - 1}
      onNext={() => (index === questions.length - 1 ? onDone() : setIndex(index + 1))}
    />
  );
}

function QuestionPage({ skill, step, question, place, last, onNext }: { skill: Skill; step: OpenStep; question: Question; place: string; last: boolean; onNext: () => void }) {
  const { saveAnswer, noteHelp, recordOf, enterQuestion, withBuddy } = useHome();
  const helpedElsewhere = Boolean(recordOf(skill.id).helpedOn?.includes(question.id));
  const [value, setValue] = useState("");
  const [wrong, setWrong] = useState<{ given: string; mark: Mark }[]>([]);
  const [help, setHelp] = useState<Help>(helpedElsewhere ? "hint" : "none");
  const [settled, setSettled] = useState<"right" | "shown" | "noted" | null>(null);
  const [overZero, setOverZero] = useState(false);
  const [reply, setReply] = useState<{ right: boolean; reply: string } | null>(null);
  const result = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  // A new question starts at its top, for the eye and for a screen reader.
  useEffect(() => {
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (help !== "none" || settled) result.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [help, settled, wrong.length, reply]);

  // The question stays "open" for the whole app until it is answered, so help
  // found in the Buddy's chat or in the lesson counts here too.
  useEffect(() => enterQuestion({ skillId: skill.id, step, questionId: question.id }), [enterQuestion, skill.id, step, question.id]);
  if (helpedElsewhere && help === "none" && !settled) setHelp("hint");

  // One quiet word after a minute without an answer. It is not help, and it
  // never comes in the Starting Check or a check.
  const [quiet, setQuiet] = useState(false);
  useEffect(() => {
    if (step === "start" || settled || help !== "none") return;
    const timer = window.setTimeout(() => setQuiet(true), QUIET_MINUTES * 60_000);
    return () => window.clearTimeout(timer);
  }, [step, settled, help, value]);

  const streak = settled === "right" ? aloneStreak(recordOf(skill.id)) : 0;
  const alone = wrong.length === 0 && help === "none";
  const moment: Moment | null =
    settled === "right" ? (alone ? (streak >= 2 ? "right-streak" : "right-first") : "right-after") : settled === "shown" ? "shown" : wrong.length > 1 ? "wrong-again" : wrong.length === 1 ? "wrong-first" : quiet && help === "none" ? "quiet" : null;
  // Each time a question is opened is its own moment, so coming back to it on
  // another day never brings back the same words.
  const [opened] = useState(() => Date.now());
  const line = useLine(moment, `q:${question.id}:${opened}:${wrong.length}:${settled ?? "open"}`, { n: streak });

  const save = (given: string, right: boolean, tries: number, helped: boolean) => saveAnswer(skill.id, step, { questionId: question.id, given, right, tries, helped });

  function submit() {
    if (isOverZero(question, value)) return setOverZero(true);
    const mark = markSample(question, value);
    if (step === "start") {
      save(value, mark.right, 1, false);
      setSettled("noted");
      return onNext();
    }
    if (mark.right) {
      save(value, true, wrong.length + 1, help !== "none");
      return setSettled("right");
    }
    noteHelp(skill.id, question.id);
    setWrong([...wrong, { given: value, mark }]);
    setHelp(help === "none" && wrong.length === 0 ? "hint" : "smaller");
    if (question.kind === "choice") setValue("");
  }

  function change(given: string) {
    setValue(given);
    setOverZero(false);
  }

  /** The child asked for help before a second try. */
  function moreHelp() {
    noteHelp(skill.id, question.id);
    setHelp(help === "none" ? "hint" : "smaller");
  }

  function showWorking() {
    save(wrong.at(-1)?.given ?? "", false, Math.max(wrong.length, 1), true);
    setHelp("working");
    setSettled("shown");
  }

  const latest = wrong.at(-1);
  const note = latest ? (latest.mark.reason === "not-simplest" ? "That is the right amount. The question asks for simplest form, so look for a number that still divides both." : question.wrongNotes?.[latest.given]) : undefined;
  const hint = question.hint ?? skill.content!.startHint;

  const mood = settled === "right" || (!settled && reply?.right) ? "proud" : !settled && help === "smaller" ? "thinking" : "ready";

  return (
    <Room
      as="form"
      onSubmit={() => {
        if (!settled && isAnswered(question, value)) submit();
      }}
      beside={
        <Beside live words={result} mood={step === "start" ? undefined : mood}>
          {settled || help !== "none" || moment === "quiet" ? null : <StepLine step={step} />}
          <Said buddy>{moment === "quiet" ? line : null}</Said>

          {settled === "right" ? (
            <Said className="k-said-right animate-scale-in">
              <p className="k-said-title flex items-center gap-2">
                <Check className="h-5 w-5" aria-hidden />
                {alone ? "Right, First Time" : "Right"}
              </p>
              <BuddyLine>{line}</BuddyLine>
              <p className="k-said-why"><Maths>{question.working}</Maths></p>
            </Said>
          ) : null}

          {!settled && help !== "none" ? (
            <Said>
              {latest ? <p className="k-said-title">Not This Time</p> : null}
              {latest ? <BuddyLine>{line}</BuddyLine> : null}
              {note ? <p className={cn(latest && "mt-2.5")}><Maths>{note}</Maths></p> : null}
              <p className={cn(latest && "k-said-why")}>
                <strong className="k-said-mark">Hint:</strong> <Maths>{hint}</Maths>
              </p>
            </Said>
          ) : null}

          {!settled && help === "smaller" && question.buddyAsk ? (
            <Said buddy>
              {withBuddy ? null : <h2 className="k-said-title mb-2">A Smaller Question First</h2>}
              <p><Maths>{question.buddyAsk.ask}</Maths></p>
              <div className="mt-3 flex flex-wrap gap-2">
                {question.buddyAsk.options.map((option) => (
                  <button key={option.text} type="button" aria-pressed={reply?.reply === option.reply} onClick={() => setReply(option)} className="k-said-pick">
                    {option.text}
                  </button>
                ))}
              </div>
              {reply ? <p className="mt-3 animate-fade-in"><Maths>{reply.reply}</Maths></p> : null}
            </Said>
          ) : null}

          {settled === "shown" ? (
            <Said>
              <h2 className="k-said-title">Here Is How It Works</h2>
              <BuddyLine>{line}</BuddyLine>
              <p className="k-said-why"><Maths>{question.working}</Maths></p>
              <p className="mt-2.5">
                The answer is <strong className="font-semibold"><Maths>{answerText(question, question.answer)}</Maths></strong>. We’ll come back to this idea before your check.
              </p>
            </Said>
          ) : null}
        </Beside>
      }
      foot={
        <>
          <div className="flex flex-wrap items-center gap-3">
            {settled ? (
              <Button key="next" autoFocus size="xl" onClick={onNext} className="w-full sm:w-auto sm:min-w-52">
                {last ? "Finish This Step" : "Next Question"}
              </Button>
            ) : (
              <>
                <Button key="answer" type="submit" size="xl" disabled={!isAnswered(question, value)} className={ANSWER_BUTTON}>
                  {step === "start" ? "Save My Answer" : "Check My Answer"}
                </Button>
                {step === "start" ? null : help === "smaller" && (reply || wrong.length >= 2) ? (
                  <Button variant="secondary" size="xl" onClick={showWorking} className="w-full sm:w-auto">
                    Show Me How
                  </Button>
                ) : help !== "smaller" ? (
                  <Button variant="secondary" size="xl" onClick={moreHelp} className="w-full sm:w-auto">
                    {help === "none" ? "I’m Stuck" : withBuddy ? "Ask the Buddy" : "Give Me a Smaller Question"}
                  </Button>
                ) : null}
              </>
            )}
          </div>
          <ReportQuestion questionId={question.id} given={settled === "right" ? value : (latest?.given ?? (isAnswered(question, value) ? value : null))} className="-ml-3 mt-2" />
        </>
      }
    >
      <div className="flex min-h-11 items-center justify-between gap-3">
        <p className="font-semibold text-content-muted">{place}</p>
        <ReadAloud text={[question.prompt, ...(question.choices?.map((c) => c.text) ?? [])].join(". ")} />
      </div>
      <h1 ref={heading} tabIndex={-1} className="k-asked">
        <Maths>{question.prompt}</Maths>
      </h1>
      <div className="k-answer">
        <AnswerInput question={question} value={value} onChange={change} disabled={settled !== null} right={settled === "right"} crossed={question.kind === "choice" ? wrong.map((w) => w.given) : []} />
      </div>
      <NotYetAnAnswer show={overZero} />
    </Room>
  );
}

/** A word from the Buddy inside a result, small enough to leave the result first.
 *  Without the Buddy the result says it all. */
function BuddyLine({ children }: { children: string }) {
  const { withBuddy } = useHome();
  return children && withBuddy ? (
    <p className="mt-1.5">
      <span className="sr-only">Krama Buddy says: </span>
      {children}
    </p>
  ) : null;
}
