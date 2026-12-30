import type { Metadata } from "next";
import { LastWord } from "@/components/public/LastWord";
import { STEPS_FOR_PARENTS } from "@/lib/stepsForParents";
import type { StepKey } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "How It Works" };

/** The two steps done alone are gold: they are what a Proof Page rests on. This
 *  is about every skill, so it says nothing of any child's own. */
const ALONE: readonly StepKey[] = ["check", "followup"];
const last = STEPS_FOR_PARENTS.length - 1;
const lit = (step: StepKey, i: number) => cn(ALONE.includes(step) && "k-lit", i === last && "k-on");
const rise = (i: number) => ({ "--i": i }) as React.CSSProperties;

/** The days of a week, as they stand on the Plan: a day of work, the day of a
 *  check, the day of a school test, and open ground. */
const DAYS = [
  { is: "work", says: "The first day of a skill holds the Starting Check and the lesson." },
  { is: "work", says: "The next one holds practice and the question from daily life." },
  { is: "check", says: "The check comes on a day of its own." },
  { is: "test", says: "On the day of a school test there is no new work." },
  { is: "missed", says: "A missed day is not a debt. The plan begins again from where your child is." },
] as const;

export default function HowItWorks() {
  return (
    <>
      <div className="on-ink k-night k-under-top">
        <section aria-labelledby="how" className="k-skill k-how">
          <div className="k-row">
            <div className="k-skill-words">
              <h1 id="how" className="k-how-title">How It Works</h1>
              <p className="k-lead k-night-soft k-skill-goal">Every skill is climbed in seven steps, over about two weeks. Your child sees only today’s part.</p>
              <div aria-hidden className="k-flight-small">
                {STEPS_FOR_PARENTS.map(({ step }, i) => (
                  <i key={step} style={rise(i)} className={lit(step, i)}>
                    {i === last ? <span className="k-ball" /> : null}
                  </i>
                ))}
              </div>
            </div>
            <ol className="k-flight">
              {STEPS_FOR_PARENTS.map(({ step, name, line }, i) => (
                <li key={step} style={rise(i)} className={cn("k-block", lit(step, i))}>
                  {i === last ? <span aria-hidden className="k-ball" /> : null}
                  <span aria-hidden className="k-rail" />
                  <h2 className="k-block-name">{name}</h2>
                  <p className="k-block-line">{line}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
        <section aria-labelledby="week" className="k-weeks">
          <div className="k-row">
            <h2 id="week" className="k-h2 k-title">Your Child’s Week</h2>
            <p className="k-lead k-night-soft k-line">You choose the days, and 10, 15 or 20 minutes. Krama turns that into a plan for the next seven days.</p>
            <ul className="k-weeks-days">
              {DAYS.map(({ is, says }) => (
                <li key={says} data-is={is} className={cn("k-weeks-day", is !== "missed" && "k-stand", is === "check" && "k-stand-gold", is === "test" && "k-stand-ink")}>
                  {is === "check" ? <span aria-hidden className="k-ball" /> : null}
                  {says}
                  {is === "test" ? <span aria-hidden className="k-stand-end" /> : null}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <div className="k-yours">
        <div className="k-row">
          <section aria-labelledby="you" className="k-stand k-stand-gold k-yours-block">
            <h2 id="you" className="k-yours-title">What You Do</h2>
            <p>About two minutes on Sunday. Read the Sunday Page, ask the question it gives you at dinner, and listen to how your child explains it.</p>
            <span aria-hidden className="k-stand-end" />
          </section>
          <div className="k-yours-words">
            <section aria-labelledby="wrong">
              <h2 id="wrong">When a Check Goes Wrong</h2>
              <p>The page says “Not There Yet”, in those words. A Recovery Session takes one idea slowly, and a fresh check follows with questions your child hasn’t seen.</p>
            </section>
            <section aria-labelledby="tutor">
              <h2 id="tutor">Beside a Tutor, Not Instead of One</h2>
              <p>Krama Home follows the school’s chapters. If your child has a tutor, the Proof Pages show both of you what to work on next.</p>
            </section>
          </div>
        </div>
      </div>
      <LastWord />
    </>
  );
}
