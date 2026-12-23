"use client";

import Link from "next/link";
import { X } from "lucide-react";
import { BuddyDock } from "@/components/buddy/BuddyDock";
import { SampleBar } from "@/components/shell/SampleBar";
import { STEPS, STEP_NAME, type StepState } from "@/lib/path";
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
  /** Help is closed: the frame turns to ink so the room itself says so. */
  closed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SampleBar />
      <header className={cn("sticky top-0 z-20 border-b xl:static", closed ? "on-ink border-brand-950 bg-brand-gradient text-white" : "border-line bg-surface")}>
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-2.5 sm:px-6">
          <Link
            href={closed ? "/today" : `/skill/${skillId}`}
            aria-label="Leave This Step"
            className={cn("-ml-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full", closed ? "hover:bg-white/15" : "hover:bg-surface-sunken")}
          >
            <X className="h-5 w-5" aria-hidden />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold leading-tight">{STEP_NAME[step]}</p>
            <p className={cn("truncate text-sm leading-tight", closed ? "text-content-inverse-muted" : "text-content-muted")}>{title}</p>
          </div>
          <div className="flex shrink-0 items-end gap-0.5 sm:gap-1" aria-hidden>
            {STEPS.map((s, i) => (
              <span
                key={s}
                style={{ height: 6 + i * 3 }}
                className={cn(
                  "w-1.5 rounded-[3px] sm:w-2.5",
                  s === step ? "bg-saffron-400" : states[s] === "done" || states[s] === "skipped" ? (closed ? "bg-white" : "bg-brand-600") : closed ? "bg-white/25" : "bg-brand-100",
                )}
              />
            ))}
          </div>
          <BuddyDock step={step} />
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-10 xl:pb-28">{children}</main>
    </div>
  );
}
