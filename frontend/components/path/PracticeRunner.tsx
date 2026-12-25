"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Lightbulb } from "lucide-react";
import { BuddyFace, type BuddyMood } from "@/components/brand/Buddy";
import { Says } from "@/components/buddy/Says";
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

  return (
    <div>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <p className="font-semibold text-content-muted">{place}</p>
        <ReadAloud text={[question.prompt, ...(question.choices?.map((c) => c.text) ?? [])].join(". ")} />
      </div>
      <h1 ref={heading} tabIndex={-1} className="mt-2 text-xl font-semibold leading-relaxed outline-hidden sm:text-2xl sm:leading-relaxed">
        <Maths>{question.prompt}</Maths>
      </h1>
      <form
        className="mt-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!settled && isAnswered(question, value)) submit();
        }}
      >
        <AnswerInput question={question} value={value} onChange={change} disabled={settled !== null} crossed={question.kind === "choice" ? wrong.map((w) => w.given) : []} />

        <NotYetAnAnswer show={overZero} />
        <div role="status">{moment === "quiet" ? <Says className="mt-6 animate-fade-in">{line}</Says> : null}</div>

        <div ref={result} aria-live="polite" className="grid gap-4 empty:hidden [&>*]:mt-6 [&>*+*]:mt-0">
          {settled === "right" ? (
            <div className="animate-scale-in rounded-3xl border border-jade-200 bg-jade-50 p-5">
              <p className="flex items-center gap-2 font-display text-xl font-semibold text-jade-800">
                <Check className="h-5 w-5" aria-hidden />
                {alone ? "Right, First Time" : "Right"}
              </p>
              <BuddyLine mood="proud">{line}</BuddyLine>
              <p className="mt-2 leading-relaxed"><Maths>{question.working}</Maths></p>
            </div>
          ) : null}

          {!settled && help !== "none" ? (
            <div className="rounded-3xl border border-line bg-surface p-5">
              {latest ? <p className="font-display text-xl font-semibold">Not This Time</p> : null}
              {latest ? <BuddyLine mood="ready">{line}</BuddyLine> : null}
              {note ? <p className={cn("leading-relaxed", latest && "mt-3")}><Maths>{note}</Maths></p> : null}
              <p className={cn("flex items-start gap-2.5 leading-relaxed", latest && "mt-3")}>
                <Lightbulb className="mt-1 h-4 w-4 shrink-0 text-saffron-600" aria-hidden />
                <span><strong className="font-semibold">Hint:</strong> <Maths>{hint}</Maths></span>
              </p>
            </div>
          ) : null}

          {!settled && help === "smaller" && question.buddyAsk ? (
            <Says card mood={reply?.right ? "proud" : "thinking"}>
              {withBuddy ? null : <h2 className="mb-2 font-display text-xl font-semibold">A Smaller Question First</h2>}
              <p><Maths>{question.buddyAsk.ask}</Maths></p>
              <div className="mt-3 flex flex-wrap gap-2">
                {question.buddyAsk.options.map((option) => (
                  <button
                    key={option.text}
                    type="button"
                    aria-pressed={reply?.reply === option.reply}
                    onClick={() => setReply(option)}
                    className={cn(
                      "min-h-11 rounded-full border px-4 text-sm font-semibold",
                      reply?.reply === option.reply ? "border-brand-700 bg-brand-700 text-white" : "border-line-field bg-surface hover:border-brand-500",
                    )}
                  >
                    {option.text}
                  </button>
                ))}
              </div>
              {reply ? <p className="mt-3 animate-fade-in"><Maths>{reply.reply}</Maths></p> : null}
            </Says>
          ) : null}

          {settled === "shown" ? (
            <div className="rounded-3xl border border-line-brand bg-surface-brand p-5">
              <h2 className="font-display text-xl font-semibold">Here Is How It Works</h2>
              <BuddyLine mood="ready">{line}</BuddyLine>
              <p className="mt-2 leading-relaxed"><Maths>{question.working}</Maths></p>
              <p className="mt-2 leading-relaxed">
                The answer is <strong className="font-semibold"><Maths>{answerText(question, question.answer)}</Maths></strong>. We’ll come back to this idea before your check.
              </p>
            </div>
          ) : null}
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-2">
          {settled ? (
            <Button key="next" autoFocus size="lg" variant="accent" onClick={onNext} className="w-full sm:w-auto">
              {last ? "Finish This Step" : "Next Question"}
            </Button>
          ) : (
            <>
              <Button key="answer" type="submit" size="lg" disabled={!isAnswered(question, value)} className="w-full sm:w-auto">
                {step === "start" ? "Save My Answer" : "Check My Answer"}
              </Button>
              {step === "start" ? null : help === "smaller" && (reply || wrong.length >= 2) ? (
                <Button variant="secondary" size="lg" onClick={showWorking} className="w-full sm:w-auto">
                  Show Me How
                </Button>
              ) : help !== "smaller" ? (
                <Button variant="secondary" size="lg" onClick={moreHelp} className="w-full sm:w-auto">
                  {help === "none" ? "I’m Stuck" : withBuddy ? "Ask the Buddy" : "Give Me a Smaller Question"}
                </Button>
              ) : null}
            </>
          )}
        </div>
      </form>
      <ReportQuestion questionId={question.id} given={settled === "right" ? value : (latest?.given ?? (isAnswered(question, value) ? value : null))} className="-ml-3 mt-4" />
    </div>
  );
}

/** A word from the Buddy inside a result, small enough to leave the result first.
 *  Without the Buddy the result says it all. */
function BuddyLine({ mood, children }: { mood: BuddyMood; children: string }) {
  const { withBuddy } = useHome();
  return children && withBuddy ? (
    <p className="mt-2 flex items-start gap-2 leading-relaxed">
      <BuddyFace mood={mood} className="-mt-0.5 h-8 w-8" />
      <span className="pt-0.5">
        <span className="sr-only">Krama Buddy says: </span>
        {children}
      </span>
    </p>
  ) : null;
}
