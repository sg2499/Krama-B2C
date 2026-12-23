import type { Metadata } from "next";
import { Page, Part, Points } from "@/components/public/Prose";
import { StartButtons } from "@/components/public/StartButtons";
import { STEPS_FOR_PARENTS } from "@/lib/stepsForParents";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "How It Works" };

export default function HowItWorks() {
  return (
    <Page title="How It Works" lead="Every skill is climbed in seven steps, over about two weeks. Your child sees only today’s part.">
      <ol className="mt-10 grid gap-3">
        {STEPS_FOR_PARENTS.map(({ step, name, line }, i) => {
          const alone = step === "check" || step === "followup";
          return (
            <li
              key={step}
              // The steps climb: each one stands a little further in than the last.
              style={{ "--in": `${i * 1.75}rem` } as React.CSSProperties}
              className={cn("rounded-2xl border p-5 sm:ml-[var(--in)]", alone ? "on-ink border-brand-900 bg-brand-gradient text-white" : "border-line-strong bg-surface")}
            >
              <h2 className="flex items-baseline gap-3 font-display text-xl font-semibold">
                <span className={cn("tabular-nums", alone ? "text-saffron-300" : "text-saffron-700")}>{i + 1}</span>
                {name}
              </h2>
              <p className={cn("mt-1 leading-relaxed", alone ? "text-content-inverse-muted" : "text-content-muted")}>{line}</p>
            </li>
          );
        })}
      </ol>

      <Part title="Your Child’s Week">
        <p>You choose the days, and 10, 15 or 20 minutes. Krama turns that into a plan for the next seven days.</p>
        <Points>
          <li>The first day of a skill holds the Starting Check and the lesson.</li>
          <li>The next one holds practice and the question from daily life.</li>
          <li>The check comes on a day of its own.</li>
          <li>On the day of a school test there is no new work.</li>
          <li>A missed day is not a debt. The plan begins again from where your child is.</li>
        </Points>
      </Part>
      <Part title="When a Check Goes Wrong">
        <p>The page says “Not There Yet”, in those words. A Recovery Session takes one idea slowly, and a fresh check follows with questions your child hasn’t seen.</p>
      </Part>
      <Part title="What You Do">
        <p>About two minutes on Sunday. Read the Sunday Page, ask the question it gives you at dinner, and listen to how your child explains it.</p>
      </Part>
      <Part title="Beside a Tutor, Not Instead of One">
        <p>Krama Home follows the school’s chapters. If your child has a tutor, the Proof Pages show both of you what to work on next.</p>
      </Part>
      <StartButtons className="mt-10" />
    </Page>
  );
}
