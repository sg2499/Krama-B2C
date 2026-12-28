"use client";

import { BuddyFace, BuddyLarge, type LargeMood } from "@/components/brand/Buddy";
import { TalkToBuddy } from "@/components/buddy/BuddyDock";
import { STEP_LINE } from "@/lib/copy";
import { useHome } from "@/lib/store";
import type { StepKey } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * The room a step happens in: a white sheet, and what stands beside it.
 * A laptop has them side by side. On a phone what stands beside comes inside
 * the sheet, between the answers and the buttons, so the order on the page is
 * always: what is asked, the help, the way on.
 *
 *   <Room as="form" beside={<Beside …/>} foot={…}>question and answers</Room>
 */
export function Room({
  as: Tag = "div",
  onSubmit,
  children,
  beside,
  foot,
  check = false,
  moment = false,
}: {
  as?: "div" | "form";
  onSubmit?: () => void;
  children: React.ReactNode;
  beside: React.ReactNode;
  foot?: React.ReactNode;
  /** In a check the few lines beside it come last on a phone. */
  check?: boolean;
  /** The first part stands on the night itself, not on the sheet. */
  moment?: boolean;
}) {
  return (
    <Tag
      className={cn("k-room", check && "k-room-check", moment && "k-room-moment")}
      onSubmit={(e: React.FormEvent) => {
        e.preventDefault();
        // Only this form's own button sends an answer, never one inside a window
        // that was opened from here.
        if (e.target === e.currentTarget) onSubmit?.();
      }}
    >
      <div className="k-room-part">{children}</div>
      {beside}
      {foot ? <div className="k-room-part k-room-foot">{foot}</div> : null}
    </Tag>
  );
}

/** What stands beside the sheet: the Buddy, if the child has it and this is a
 *  place for it, then the words, then the way to talk to it. */
export function Beside({ mood, live = false, words, children }: { mood?: LargeMood; live?: boolean; words?: React.Ref<HTMLDivElement>; children?: React.ReactNode }) {
  const { withBuddy } = useHome();
  return (
    <div className="k-beside">
      {withBuddy && mood ? <BuddyLarge mood={mood} /> : null}
      {withBuddy && mood ? <BuddyFace mood={mood} className="k-beside-face" /> : null}
      <div ref={words} aria-live={live ? "polite" : undefined} className="k-beside-words">
        {children}
      </div>
      <TalkToBuddy className="k-beside-talk" />
    </div>
  );
}

/** The button that sends an answer. Until there is one it is plainly asleep. */
export const ANSWER_BUTTON = "w-full sm:w-auto sm:min-w-52 disabled:bg-[#dedaef] disabled:bg-none disabled:text-[#615f78] disabled:opacity-100 disabled:shadow-none";

/** One thing said beside the sheet. `buddy` is for the Buddy's own words. */
export function Said({ buddy = false, children, className }: { buddy?: boolean; children: React.ReactNode; className?: string }) {
  const { withBuddy } = useHome();
  if (!children) return null;
  return (
    <div className={cn("k-said", className)}>
      {buddy && withBuddy ? <span className="sr-only">Krama Buddy says: </span> : null}
      {children}
    </div>
  );
}

/** For a child without the Buddy, and in the Starting Check: what this step is,
 *  where the Buddy would stand. Only a laptop has room beside the sheet. */
export function StepLine({ step }: { step: StepKey }) {
  const { withBuddy } = useHome();
  return withBuddy && step !== "start" ? null : <p className="k-step-line">{STEP_LINE[step]}</p>;
}
