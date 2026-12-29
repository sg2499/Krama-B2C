"use client";

import Link from "next/link";
import { X } from "lucide-react";
import { BuddyDock, BuddyWithin } from "@/components/buddy/BuddyDock";
import { MiniClimb } from "@/components/path/MiniClimb";
import { SampleBar } from "@/components/shell/SampleBar";
import { STEPS, STEP_NAME, type StepState } from "@/lib/path";
import { useHome } from "@/lib/store";
import type { StepKey } from "@/lib/types";
import { cn } from "@/lib/utils";

/** One step, with nothing else on the screen. */
export function FocusFrame({
  skillId,
  title,
  step,
  states,
  closed = false,
  children,
}: {
  skillId: string;
  title: string;
  step: StepKey;
  states: Record<StepKey, StepState>;
  /** Help with the questions is closed: the room turns darker to say so. */
  closed?: boolean;
  children: React.ReactNode;
}) {
  const climb = Object.fromEntries(STEPS.map((s) => [s, s === step ? "now" : states[s] === "now" ? "later" : states[s]])) as Record<StepKey, StepState>;
  return (
    <RoomFrame name={STEP_NAME[step]} title={title} leave={{ label: "Leave This Step", href: closed ? "/today" : `/skill/${skillId}` }} marks={<MiniClimb onInk states={climb} />} step={step} closed={closed}>
      {children}
    </RoomFrame>
  );
}

/** The room itself: a bar with the way out, what this is, how far along it is,
 *  and the way to the Buddy or to a person. */
export function RoomFrame({
  name,
  title,
  leave,
  marks,
  step,
  closed = false,
  children,
}: {
  name: string;
  title: string;
  leave: { label: string; href: string };
  marks: React.ReactNode;
  step?: StepKey;
  closed?: boolean;
  children: React.ReactNode;
}) {
  // Without the Buddy the way to a person is in this bar, so the bar stays.
  const { withBuddy } = useHome();
  return (
    <BuddyWithin>
      <div className={cn("k-night flex min-h-dvh flex-col", closed && "k-night-check")}>
        <SampleBar />
        <header className={cn("on-ink k-room-bar sticky top-0 z-20", closed && "k-room-bar-check", withBuddy ? "min-[68rem]:static" : "k-room-bar-stay")}>
          <Link href={leave.href} aria-label={leave.label} className="-ml-1.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white/10 hover:bg-white/20">
            <X className="h-5 w-5" aria-hidden />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold leading-snug">{name}</p>
            <p className="k-night-soft truncate text-sm leading-snug">{title}</p>
          </div>
          {marks}
          <BuddyDock step={step} room />
        </header>
        <main className="flex flex-1 flex-col">{children}</main>
      </div>
    </BuddyWithin>
  );
}
