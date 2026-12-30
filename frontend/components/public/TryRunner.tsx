"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { ChapterBand } from "@/components/learn/ChapterBand";
import { AnswerInput, isAnswered } from "@/components/path/AnswerInput";
import { LessonAloud, LessonBody } from "@/components/path/LessonView";
import { Maths } from "@/components/path/Maths";
import { ANSWER_BUTTON } from "@/components/path/answerButton";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ReadAloud } from "@/components/ui/ReadAloud";
import { openCheck } from "@/lib/path";
import { CHILD } from "@/lib/sample/family";
import { answerText, markSample } from "@/lib/sampleMarking";
import type { Question, Skill } from "@/lib/types";
import { cn } from "@/lib/utils";
import { WayIn } from "./StartButtons";
import { useKept } from "./useKept";

type How = "alone" | "helped" | "shown";
/** The rest of the climb. The two checks done alone are gold, as on How It Works. */
const AFTER = [
  "A question from daily life, and a fix for any wobble underneath.",
  "Two new questions alone, with no help on them.",
  "Two more, a week later. Only then is the skill Mastered, and you get the Proof Page.",
];
const rise = (i: number) => ({ "--i": i }) as React.CSSProperties;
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
      <ChapterBand title="This Is Closed for Now">
        <p className="leading-relaxed">{CHILD.firstName} has a check open in this browser. It is done alone, so lessons stay closed until the last answer.</p>
        <ButtonLink href={`/step/${lock.skillId}`} size="xl" fullWidth className="mt-5">Go to the Check</ButtonLink>
      </ChapterBand>
    );

  return (
    <div ref={top} tabIndex={-1} className="k-tall outline-hidden">
      {at === "lesson" ? (
        <>
          <section className="k-night k-under-top k-band">
            <div className="k-row">
              <div className="on-ink k-lesson-top">
                <div className="w-full">
                  <p className="k-try-first">Try One Skill: one lesson, then {questions.length} questions. No sign-up, and nothing is kept.</p>
                  <h1 className="k-skill-title">{skill.title}</h1>
                </div>
                <p className="k-lead k-night-soft min-w-0 flex-1">{skill.content!.lesson.goal}</p>
                <LessonAloud skill={skill} onNight />
              </div>
            </div>
          </section>
          <section className="k-paper">
            <div className="k-edge">
              <LessonBody skill={skill} />
              <Button size="xl" variant="gold" className="mt-7 w-full sm:w-auto" onClick={() => go(0)}>
                Start the Questions
              </Button>
            </div>
          </section>
        </>
      ) : at < questions.length ? (
        <TryQuestion
          key={questions[at]!.id}
          question={questions[at]!}
          hint={questions[at]!.hint ?? skill.content!.startHint}
          at={at}
          of={questions.length}
          onNext={(how) => {
            setResults((r) => [...r, how]);
            go(at + 1);
          }}
        />
      ) : (
        <div className="on-ink k-night k-under-top k-tried">
          <div className="k-row">
            <h1 className="k-tried-title">That Was One Skill</h1>
            <div className="on-paper k-stand k-tried-list">
              <ol>
                {questions.map((q, i) => (
                  <li key={q.id}>
                    <span><Maths>{q.prompt}</Maths></span>
                    <strong>{HOW[results[i] ?? "shown"]}</strong>
                  </li>
                ))}
              </ol>
              <span aria-hidden className="k-stand-end" />
            </div>
            <h2 className="k-h2 k-tried-after">What Comes After This in Krama Home</h2>
            <ul className="k-three k-three-told">
              {AFTER.map((line, i) => (
                <li key={line} style={rise(i)} className={cn("k-block", i > 0 && "k-lit", i === 2 && "k-on")}>
                  {i === 2 ? <span aria-hidden className="k-ball" /> : null}
                  {line}
                </li>
              ))}
            </ul>
            <div className="k-tried-ways">
              <WayIn />
              <Button variant="quiet" size="xl" onClick={() => { setResults([]); go("lesson"); }}>
                Start This Skill Again
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TryQuestion({ question, hint, at, of, onNext }: { question: Question; hint: string; at: number; of: number; onNext: (how: How) => void }) {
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
    <div className="on-ink k-night k-under-top k-try">
      <form
        className="k-room"
        onSubmit={(e) => {
          e.preventDefault();
          if (!settled && isAnswered(question, value)) submit();
        }}
      >
        <div className="on-paper k-room-part">
          <div className="flex min-h-11 items-center justify-between gap-3">
            <p className="font-semibold text-content-muted">Question {at + 1} of {of}</p>
            <ReadAloud text={[question.prompt, ...(question.choices?.map((c) => c.text) ?? [])].join(". ")} />
          </div>
          <h1 className="k-asked"><Maths>{question.prompt}</Maths></h1>
          <div className="k-answer">
            <AnswerInput question={question} value={value} onChange={setValue} disabled={settled !== null} right={settled === "alone" || settled === "helped"} crossed={question.kind === "choice" ? wrong.map((w) => w.given) : []} />
          </div>
        </div>
        <div className="k-beside">
          <div ref={result} aria-live="polite" className="k-beside-words">
            {settled ? (
              <div className={cn("k-said", settled !== "shown" && "k-said-right")}>
                <h2 className="k-said-title">
                  {settled === "shown" ? null : <Check className="mr-2 inline h-5 w-5" aria-hidden />}
                  {settled === "alone" ? "Right, First Time" : settled === "helped" ? "Right" : "Here Is How It Works"}
                </h2>
                <p className="mt-2"><Maths>{question.working}</Maths></p>
                {settled === "shown" ? <p className="mt-2">The answer is <strong className="font-semibold"><Maths>{answerText(question, question.answer)}</Maths></strong>.</p> : null}
              </div>
            ) : hinted ? (
              <div className="k-said">
                {latest ? <h2 className="k-said-title">Not This Time</h2> : null}
                {note ? <p className="mt-2"><Maths>{note}</Maths></p> : null}
                <p className={cn(latest && "k-said-why")}>
                  <strong className="k-said-mark">Hint:</strong> <Maths>{hint}</Maths>
                </p>
              </div>
            ) : null}
          </div>
          <ol aria-hidden className="k-three">
            {Array.from({ length: of }, (_, i) => (
              <li key={i} style={rise(i)} className={cn("k-block", i <= at && "k-lit", i === at && "k-on")}>
                {i === at ? <span className="k-ball" /> : null}
                {i + 1}
              </li>
            ))}
          </ol>
        </div>
        <div className="on-paper k-room-part k-room-foot flex flex-wrap gap-3">
          {settled ? (
            <Button key="next" autoFocus size="xl" className="w-full sm:w-auto" onClick={() => onNext(settled)}>
              {at === of - 1 ? "See How It Went" : "Next Question"}
            </Button>
          ) : (
            <>
              <Button key="answer" type="submit" size="xl" disabled={!isAnswered(question, value)} className={ANSWER_BUTTON}>Check My Answer</Button>
              <Button variant="secondary" size="xl" className="w-full sm:w-auto" onClick={() => (hinted ? setSettled("shown") : setHinted(true))}>
                {hinted ? "Show Me How" : "I’m Stuck"}
              </Button>
            </>
          )}
        </div>
      </form>
    </div>
  );
}
