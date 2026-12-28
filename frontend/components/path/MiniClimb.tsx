import { STEPS, type StepState } from "@/lib/path";
import type { StepKey } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The seven steps as seven small bars, beside words that say the same. */
export function MiniClimb({ states, onInk = false, className }: { states: Record<StepKey, StepState>; onInk?: boolean; className?: string }) {
  return (
    <div aria-hidden className={cn("k-mini", onInk && "k-mini-ink", className)}>
      {STEPS.map((step, i) => (
        <i key={step} style={{ height: 10 + i * 4 }} className={states[step] === "now" ? "k-mini-now" : states[step] === "later" ? undefined : "k-mini-done"} />
      ))}
    </div>
  );
}
