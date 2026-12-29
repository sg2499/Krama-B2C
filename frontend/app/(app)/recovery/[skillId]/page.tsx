"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Check } from "lucide-react";
import { BuddyLarge } from "@/components/brand/Buddy";
import { TalkToBuddy } from "@/components/buddy/BuddyDock";
import { useLine } from "@/components/buddy/useLine";
import { HelpClosed } from "@/components/HelpClosed";
import { ChapterBand } from "@/components/learn/ChapterBand";
import { RoomFrame } from "@/components/path/FocusFrame";
import { Maths } from "@/components/path/Maths";
import { AreaPicture, FractionPicture } from "@/components/path/Pictures";
import { ANSWER_BUTTON, Beside, Room, Said } from "@/components/path/Room";
import { ChildShell } from "@/components/shell/ChildShell";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ReadAloud } from "@/components/ui/ReadAloud";
import { PLAIN } from "@/lib/plain";
import { endOf, smallQuestions } from "@/lib/recovery";
import { findSkill } from "@/lib/sample/course";
import { useHome } from "@/lib/store";
import type { Skill } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The room opens only when a Recovery Session is waiting. Any other visit gets
 *  an ordinary page, inside ChildShell, which also sends a child who has not
 *  been welcomed yet to Welcome. */
export default function RecoveryPage() {
  const { skillId } = useParams<{ skillId: string }>();
  const { nextOf, lock, met, helloBefore } = useHome();
  const skill = findSkill(skillId)?.skill;
  // Asked once: the session ends the need for itself, and its end is still read.
  const [needed] = useState(() => met && !helloBefore(`/recovery/${skillId}`) && nextOf(skillId).kind === "recover");
  if (skill?.content && needed && !lock) return <Recovery key={skillId} skill={skill} content={skill.content} />;
  return (
    <ChildShell>
      <HelpClosed>
        <ChapterBand title="No Recovery Session Needed">
          <p className="leading-relaxed">A Recovery Session opens when a check shows that something slipped. Nothing is waiting for you.</p>
          <ButtonLink href="/today" size="xl" fullWidth className="mt-5">Back to Today</ButtonLink>
        </ChapterBand>
      </HelpClosed>
    </ChildShell>
  );
}

/** One weak idea, taken again from the start. */
function Recovery({ skill, content }: { skill: Skill; content: NonNullable<Skill["content"]> }) {
  const { finishRecovery, today, withBuddy } = useHome();
  const [asked] = useState(() => smallQuestions(content));
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const reply = useRef<HTMLDivElement>(null);
  const startLine = useLine("today-recover", `recover-start:${skill.id}:${today}`, { title: skill.title });
  const end = endOf(asked.length);
  // The Buddy's lines are about what was talked through. After the picture alone
  // nothing was, so the page says it in its own words.
  const talked = asked.length > 0;
  const endLine = useLine(at === end && talked ? "recover-end" : null, `recover:${skill.id}:${today}`);
  const question = asked[at - 1];
  const option = question && picked !== null ? question.buddyAsk.options[picked] : undefined;

  const next = () => {
    const to = at + 1;
    if (to === end) finishRecovery(skill.id);
    setPicked(null);
    setAt(to);
  };
  // Each part starts at its top, for the eye and for a screen reader.
  useEffect(() => {
    if (at === 0) return;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [at]);
  useEffect(() => {
    if (picked !== null) reply.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [picked]);

  const place = `Part ${at + 1} of ${end + 1}`;
  return (
    <RoomFrame
      name="Recovery Session"
      title={skill.title}
      leave={{ label: "Leave the Recovery Session", href: at === end ? "/today" : `/skill/${skill.id}` }}
      marks={
        <div aria-hidden className="k-parts">
          {Array.from({ length: end + 1 }, (_, i) => (
            <i key={i} className={i < at ? "k-parts-done" : i === at ? "k-parts-now" : undefined} />
          ))}
        </div>
      }
    >
      {at === end ? (
        <section className="on-ink k-recovered">
          <div className="k-row">
            {withBuddy ? <BuddyLarge mood="proud" moods={["proud"]} className="k-recovered-face" /> : null}
            <div className="k-recovered-words">
              <h1 ref={heading} tabIndex={-1} className="k-recovered-title outline-hidden">You Went Back for It</h1>
              <p className="k-lead mt-5">
                {withBuddy && talked ? <span className="sr-only">Krama Buddy says: </span> : null}
                {talked ? endLine : PLAIN["recover-end"]}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3">
                <ButtonLink href="/today" variant="gold" size="xl" className="w-full sm:w-auto">Back to Today</ButtonLink>
                {/* On anything narrower the bar has it. */}
                <TalkToBuddy className="min-h-11 font-semibold underline decoration-saffron-400 decoration-2 underline-offset-[6px] max-[68rem]:hidden" />
              </div>
            </div>
          </div>
        </section>
      ) : question ? (
        <Room
          key={question.id}
          beside={
            <Beside live words={reply} mood={option?.right ? "proud" : "thinking"}>
              {option ? <Said className={option.right ? "k-said-right" : undefined}><Maths>{option.reply}</Maths></Said> : null}
            </Beside>
          }
          foot={
            <Button size="xl" disabled={!option?.right} className={ANSWER_BUTTON} onClick={next}>Next</Button>
          }
        >
          <Place words={place} text={question.buddyAsk.ask} />
          <p className="k-from">
            <strong>The idea comes from this question</strong>
            <Maths>{question.prompt}</Maths>
          </p>
          <h1 ref={heading} tabIndex={-1} className={cn("k-small-ask outline-hidden", question.buddyAsk.ask.length > 60 && "k-small-ask-long")}>
            <Maths>{question.buddyAsk.ask}</Maths>
          </h1>
          <div role="group" aria-label="Choose one answer" className="k-choices mt-6 grid gap-3">
            {question.buddyAsk.options.map((o, i) => {
              const on = picked === i;
              return (
                <button
                  key={o.text}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPicked(i)}
                  className={cn("flex min-h-16 items-center justify-between gap-3 rounded-2xl border px-5 py-3 text-left text-lg font-semibold leading-snug", on && o.right ? "border-jade-600 bg-jade-50 ring-1 ring-jade-600" : on ? "border-brand-600 bg-surface-brand ring-1 ring-brand-600" : "border-line-field bg-surface hover:border-brand-500")}
                >
                  <span><Maths>{o.text}</Maths></span>
                  {on && o.right ? <Check className="h-5 w-5 shrink-0 text-jade-700" aria-label="Right" /> : null}
                </button>
              );
            })}
          </div>
        </Room>
      ) : (
        <Room
          beside={<Beside mood="ready">{withBuddy ? <Said buddy>{startLine}</Said> : <p className="k-step-line">A Recovery Session takes the idea slowly, and a fresh check follows.</p>}</Beside>}
          foot={<Button size="xl" className="w-full sm:w-auto" onClick={next}>I’ve Got It</Button>}
        >
          <Place words={place} text={`${content.lesson.before} Play with this until you can say what stays the same.`} />
          <h1 className="k-room-title">Start With the Picture</h1>
          <div className="k-leaf k-recover mt-5">
            <div className="k-leaf-two">
              <div className="k-leaf-words">
                <p><Maths>{content.lesson.before}</Maths></p>
                <p className="k-play">Play with this until you can say what stays the same.</p>
              </div>
              {content.lesson.picture === "fraction" ? <FractionPicture /> : <AreaPicture />}
            </div>
          </div>
        </Room>
      )}
    </RoomFrame>
  );
}

function Place({ words, text }: { words: string; text: string }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <p className="font-semibold text-content-muted">{words}</p>
      <ReadAloud text={text} />
    </div>
  );
}
