"use client";

import { BuddyFace } from "@/components/brand/Buddy";
import type { StepState } from "@/lib/path";
import { useHome } from "@/lib/store";
import type { StepKey } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Staircase } from "./Staircase";

/** The one big moment of a skill: the whole staircase lights, step by step, and
 *  the Buddy lands on the top one if the child has the Buddy. Shown once, when the second check is passed. */
export function MasteredMoment({ title, line, states }: { title: string; line: string; states: Record<StepKey, StepState> }) {
  const { withBuddy } = useHome();
  return (
    <section className="on-ink overflow-hidden rounded-4xl bg-brand-gradient px-6 pb-8 pt-10 text-white shadow-panel sm:px-10 sm:pb-10">
      <div className={cn("relative mx-auto max-w-sm", withBuddy && "pt-10")}>
        <Staircase states={states} onInk climb />
        {withBuddy ? <BuddyFace mood="proud" className="absolute right-[3%] top-0 h-14 w-14 animate-hop-in sm:h-16 sm:w-16" /> : null}
      </div>
      <h1 className="mt-8 text-center font-display text-display-lg font-semibold sm:text-display-xl">Mastered</h1>
      <p className="mt-2 text-center font-semibold text-saffron-200">{title}</p>
      <p className="mx-auto mt-4 max-w-md text-center leading-relaxed sm:text-lg">{line}</p>
    </section>
  );
}
