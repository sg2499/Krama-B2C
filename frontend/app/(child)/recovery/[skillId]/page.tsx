"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { BuddySays } from "@/components/buddy/BuddySays";
import { useLine } from "@/components/buddy/useLine";
import { HelpClosed } from "@/components/HelpClosed";
import { Missing } from "@/components/Missing";
import { Maths } from "@/components/path/Maths";
import { AreaPicture, FractionPicture } from "@/components/path/Pictures";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ReadAloud } from "@/components/ui/ReadAloud";
import { findSkill } from "@/lib/sample/course";
import { useHome } from "@/lib/store";
import { cn } from "@/lib/utils";

export default function RecoveryPage() {
  return (
    <HelpClosed>
      <Recovery />
    </HelpClosed>
  );
}

/** One weak idea, taken again from the start with the Buddy. */
function Recovery() {
  const { skillId } = useParams<{ skillId: string }>();
  const { nextOf, finishRecovery, today } = useHome();
  const skill = findSkill(skillId)?.skill;
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const endLine = useLine("recover-end", `recover:${skillId}:${today}`);
  const [needed] = useState(() => nextOf(skillId).kind === "recover");

  if (!skill?.content || !needed)
    return (
      <Missing title="No Recovery Session Needed" href="/today" action="Back to Today">
        A Recovery Session opens when a check shows that something slipped. Nothing is waiting for you.
      </Missing>
    );

  const { lesson, questions } = skill.content;
  const asks = questions.filter((q) => q.buddyAsk && (q.step === "fix" || q.step === "practise")).slice(-2);
  const ask = asks[at - 1]?.buddyAsk;
  const option = ask && picked !== null ? ask.options[picked] : undefined;
  const last = asks.length + 1;
  const go = () => {
    setPicked(null);
    setAt(at + 1);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display text-display-md font-semibold">Recovery Session</h1>
      <p className="mt-1 text-content-muted">
        {skill.title}, part {Math.min(at + 1, last + 1)} of {last + 1}
      </p>
      {at === 0 ? (
        <>
          <BuddySays className="mt-6">
            <p><Maths>{lesson.before}</Maths></p>
            <div className="-ml-3 mt-1"><ReadAloud text={lesson.before} /></div>
          </BuddySays>
          <p className="mb-4 mt-6 font-semibold">Play with this until you can say what stays the same.</p>
          {lesson.picture === "fraction" ? <FractionPicture /> : <AreaPicture />}
          <Button size="lg" variant="accent" className="mt-8 w-full sm:w-auto" onClick={go}>I’ve Got It</Button>
        </>
      ) : at < last && ask ? (
        <>
          <p className="mt-6 rounded-3xl border border-line bg-surface p-5 leading-relaxed">
            <span className="mb-1 block text-sm font-semibold text-content-muted">The idea comes from this question</span>
            <Maths>{asks[at - 1]!.prompt}</Maths>
          </p>
          <BuddySays key={at} mood={option?.right ? "proud" : "thinking"} className="mt-6 sm:text-lg">
            <p><Maths>{ask.ask}</Maths></p>
          </BuddySays>
          <div className="mt-5 grid gap-3 sm:pl-17">
            {ask.options.map((o, i) => (
              <button
                key={o.text}
                type="button"
                aria-pressed={picked === i}
                onClick={() => setPicked(i)}
                className={cn("min-h-14 rounded-2xl border px-5 text-left text-lg font-semibold", picked === i ? "border-brand-600 bg-surface-brand ring-1 ring-brand-600" : "border-line-field bg-surface hover:border-brand-500")}
              >
                {o.text}
              </button>
            ))}
            <p aria-live="polite" className="min-h-8 leading-relaxed">{option ? <Maths>{option.reply}</Maths> : null}</p>
          </div>
          <Button size="lg" variant="accent" disabled={!option?.right} className="mt-4 w-full sm:ml-17 sm:w-auto" onClick={() => {
            if (at + 1 === last) finishRecovery(skill.id);
            go();
          }}>Next</Button>
        </>
      ) : (
        <>
          <BuddySays mood="proud" className="mt-6 sm:text-lg">
            {at < last ? null : endLine}
          </BuddySays>
          <ButtonLink href="/today" size="lg" variant="accent" className="mt-8 w-full sm:w-auto">Back to Today</ButtonLink>
        </>
      )}
    </div>
  );
}
