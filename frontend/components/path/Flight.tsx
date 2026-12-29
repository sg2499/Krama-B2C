import { Check } from "lucide-react";
import { STEP_LINE } from "@/lib/copy";
import type { Climb } from "@/lib/climb";
import { STEP_NAME, type StepState } from "@/lib/path";
import type { StepKey } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * The seven steps of a skill as seven blocks of glass, each with its name and
 * what it asks. A wide screen has them side by side, going up. On anything
 * narrower the same list stands on a white sheet, and `FlightPicture` shows the
 * climb. Both say what the record says: gold is done, the light is where the
 * child is, dark is still to come.
 */
const block = (i: number, climb: Climb) => cn(climb.steps[i]!.lit && "k-lit", climb.now && i === climb.at && "k-on");
const rise = (i: number) => ({ "--i": i }) as React.CSSProperties;

export function Flight({ climb, states }: { climb: Climb; states: Record<StepKey, StepState> }) {
  return (
    <ol className="k-flight">
      {climb.steps.map(({ step, done, tick }, i) => (
        <li key={step} style={rise(i)} aria-current={climb.now && i === climb.at ? "step" : undefined} className={cn("k-block", block(i, climb))}>
          {i === climb.at ? <span aria-hidden className="k-ball" /> : null}
          {tick ? <Check aria-hidden className="k-tick" strokeWidth={3} /> : null}
          <span aria-hidden className="k-rail">{done ? <Check strokeWidth={4} /> : null}</span>
          <span className="k-block-name">
            {STEP_NAME[step]}
            {done ? <span className="sr-only"> (Done)</span> : null}
          </span>
          <span className="k-block-line">{states[step] === "skipped" ? "Not needed. Your practice was solid." : STEP_LINE[step]}</span>
        </li>
      ))}
    </ol>
  );
}

/** The same climb, small, for a phone. The list under it says it in words. */
export function FlightPicture({ climb }: { climb: Climb }) {
  return (
    <div aria-hidden className="k-flight-small">
      {climb.steps.map(({ step }, i) => (
        <i key={step} style={rise(i)} className={block(i, climb)}>
          {i === climb.at ? <span className="k-ball" /> : null}
        </i>
      ))}
    </div>
  );
}
