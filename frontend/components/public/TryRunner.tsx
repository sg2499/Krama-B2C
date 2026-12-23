"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Lightbulb } from "lucide-react";
import { AnswerInput, isAnswered } from "@/components/path/AnswerInput";
import { LessonView } from "@/components/path/LessonView";
import { Maths } from "@/components/path/Maths";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ReadAloud } from "@/components/ui/ReadAloud";
import { openCheck } from "@/lib/path";
import { CHILD } from "@/lib/sample/family";
import { answerText, markSample } from "@/lib/sampleMarking";
import type { Question, Skill } from "@/lib/types";
import { cn } from "@/lib/utils";
import { StartButtons } from "./StartButtons";
import { useKept } from "./useKept";

type How = "alone" | "helped" | "shown";
const HOW: Record<How, string> = { alone: "Right, First Time", helped: "Right, With a Hint", shown: "Shown How" };

/** One lesson and three questions for anyone, with approved hints. No sign-up,
 *  no Buddy, no AI. It lives in this page alone and is gone when it closes. */
export function TryRunner({ skill }: { skill: Skill }) {
  const { records } = useKept();
  const lock = openCheck(records);
  const questions = skill.content!.questions;
  const [at, setAt] = useState<"lesson" | number>("lesson");
  const [results, setResults] = useState<How[]>([]);
  const top = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo({ top: 0 });
    top.current?.focus({ preventScroll: true });
  }, [at]);
  const go = (to: "lesson" | number) => {
    moved.current = true;
    setAt(to);
  };

  // A lesson is help, wherever it is opened. While a check is open in this
  // browser, this one is closed too.
  if (lock)
    return (
      <div className="mx-auto max-w-xl py-6">
        <h1 className="font-display text-display-md font-semibold">This Is Closed for Now</h1>
        <p className="mt-4 text-lg leading-relaxed text-content-muted">{CHILD.firstName} has a check open in this browser. It is done alone, so lessons stay closed until the last answer.</p>
        <ButtonLink href={`/step/${lock.skillId}`} variant="accent" size="lg" className="mt-6">Go to the Check</ButtonLink>
      </div>
    );

  return (
    <div ref={top} tabIndex={-1} className="outline-hidden">
      {at === "lesson" ? (
        <>
          <p className="text-content-muted">Try One Skill: one lesson, then {questions.length} questions. No sign-up, and nothing is kept.</p>
          <div className="mt-4">
            <LessonView skill={skill} />
          </div>
          <Button size="lg" variant="accent" className="mt-10 w-full sm:w-auto" onClick={() => go(0)}>
            Start the Questions
          </Button>
        </>
      ) : at < questions.length ? (
        <TryQuestion
          key={questions[at]!.id}
          question={questions[at]!}
          hint={questions[at]!.hint ?? skill.content!.startHint}
          place={`Question ${at + 1} of ${questions.length}`}
          last={at === questions.length - 1}
          onNext={(how) => {
            setResults((r) => [...r, how]);
            go(at + 1);
          }}
        />
      ) : (
        <>
          <h1 className="font-display text-display-md font-semibold sm:text-display-lg">That Was One Skill</h1>
          <ol className="mt-6 border-t border-line-strong">
            {questions.map((q, i) => (
              <li key={q.id} className="flex flex-col gap-1 border-b border-line-strong py-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8">
                <span className="leading-relaxed"><Maths>{q.prompt}</Maths></span>
                <strong className="shrink-0 font-semibold text-content-brand">{HOW[results[i] ?? "shown"]}</strong>
              </li>
            ))}
          </ol>
          <h2 className="mt-10 font-display text-display-sm font-semibold">What Comes After This in Krama Home</h2>
          <ul className="mt-3 grid list-disc gap-2.5 pl-5 text-lg leading-relaxed marker:text-saffron-600">
            <li>A question from daily life, and a fix for any wobble underneath.</li>
            <li>Two new questions alone, with all help closed.</li>
            <li>Two more, a week later. Only then is the skill Mastered, and you get the Proof Page.</li>
          </ul>
          <StartButtons withTry={false} className="mt-8" />
          <Button variant="ghost" className="mt-3 -ml-2" onClick={() => { setResults([]); go("lesson"); }}>
            Start This Skill Again
          </Button>
        </>
      )}
    </div>
  );
}

function TryQuestion({ question, hint, place, last, onNext }: { question: Question; hint: string; place: string; last: boolean; onNext: (how: How) => void }) {
  const [value, setValue] = useState("");
  const [wrong, setWrong] = useState<{ given: string; reason?: string }[]>([]);
  const [hinted, setHinted] = useState(false);
  const [settled, setSettled] = useState<How | null>(null);
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (hinted || settled) result.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [hinted, settled, wrong.length]);

  function submit() {
    const mark = markSample(question, value);
    if (mark.right) return setSettled(hinted ? "helped" : "alone");
    setWrong([...wrong, { given: value, reason: mark.reason }]);
    setHinted(true);
    if (question.kind === "choice") setValue("");
  }
  const latest = wrong.at(-1);
  const note = latest ? (latest.reason === "unit" ? "The number is right. The unit isn’t." : question.wrongNotes?.[latest.given]) : undefined;

  return (
    <div>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <p className="font-semibold text-content-muted">{place}</p>
        <ReadAloud text={[question.prompt, ...(question.choices?.map((c) => c.text) ?? [])].join(". ")} />
      </div>
      <h1 className="mt-2 text-xl font-semibold leading-relaxed sm:text-2xl sm:leading-relaxed"><Maths>{question.prompt}</Maths></h1>
      <form
        className="mt-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!settled && isAnswered(question, value)) submit();
        }}
      >
        <AnswerInput question={question} value={value} onChange={setValue} disabled={settled !== null} crossed={question.kind === "choice" ? wrong.map((w) => w.given) : []} />
        <div ref={result} aria-live="polite" className="[&>*]:mt-6">
          {settled ? (
            <div className={cn("rounded-3xl border p-5", settled === "shown" ? "border-line-brand bg-surface-brand" : "border-jade-200 bg-jade-50")}>
              <h2 className={cn("flex items-center gap-2 font-display text-xl font-semibold", settled !== "shown" && "text-jade-800")}>
                {settled === "shown" ? null : <Check className="h-5 w-5" aria-hidden />}
                {settled === "alone" ? "Right, First Time" : settled === "helped" ? "Right" : "Here Is How It Works"}
              </h2>
              <p className="mt-2 leading-relaxed"><Maths>{question.working}</Maths></p>
              {settled === "shown" ? <p className="mt-2 leading-relaxed">The answer is <strong className="font-semibold"><Maths>{answerText(question, question.answer)}</Maths></strong>.</p> : null}
            </div>
          ) : hinted ? (
            <div className="rounded-3xl border border-line bg-surface p-5">
              {latest ? <h2 className="font-display text-xl font-semibold">Not This Time</h2> : null}
              {note ? <p className="mt-2 leading-relaxed"><Maths>{note}</Maths></p> : null}
              <p className={cn("flex items-start gap-2.5 leading-relaxed", latest && "mt-2")}>
                <Lightbulb className="mt-1 h-4 w-4 shrink-0 text-saffron-600" aria-hidden />
                <span><strong className="font-semibold">Hint:</strong> <Maths>{hint}</Maths></span>
              </p>
            </div>
          ) : null}
        </div>
        <div className="mt-7 flex flex-wrap gap-3">
          {settled ? (
            <Button key="next" autoFocus size="lg" variant="accent" className="w-full sm:w-auto" onClick={() => onNext(settled)}>
              {last ? "See How It Went" : "Next Question"}
            </Button>
          ) : (
            <>
              <Button key="answer" type="submit" size="lg" disabled={!isAnswered(question, value)} className="w-full sm:w-auto">Check My Answer</Button>
              <Button variant="secondary" size="lg" className="w-full sm:w-auto" onClick={() => (hinted ? setSettled("shown") : setHinted(true))}>
                {hinted ? "Show Me How" : "I’m Stuck"}
              </Button>
            </>
          )}
        </div>
      </form>
    </div>
  );
}
