import { STEPS, STEP_NAME, type StepState } from "@/lib/path";
import type { StepKey } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * A skill as a flight of seven steps, the Krama mark straightened out: done
 * steps are lit, the step you are on is gold, the rest are still to climb.
 * The picture repeats what the words beside it say, so it is described once
 * for a screen reader and never carries meaning alone.
 */
const TREAD = 40;
const RISE = 15;
const DEPTH = 9;

export function Staircase({
  states,
  onInk = false,
  climb = false,
  className,
}: {
  states: Record<StepKey, StepState>;
  onInk?: boolean;
  /** The steps rise one after another, once: for the moment a skill is Mastered. */
  climb?: boolean;
  className?: string;
}) {
  const width = TREAD * STEPS.length + DEPTH * 2;
  const height = RISE * STEPS.length + DEPTH + 34;
  const done = STEPS.filter((s) => states[s] === "done" || states[s] === "skipped").length;
  const now = STEPS.find((s) => states[s] === "now");
  const colours = (state: StepState) => {
    if (state === "now") return { top: "#FEEFCB", front: "#F9AB2B", side: "#D06B06" };
    if (state === "done" || state === "skipped")
      return onInk ? { top: "#FFFFFF", front: "#ADA5E4", side: "#6355BC" } : { top: "#CFCBF0", front: "#6355BC", side: "#3C3489" };
    return onInk ? { top: "#A79FDF", front: "#4A40A0", side: "#2E2870" } : { top: "#FFFFFF", front: "#E7E5F8", side: "#CFCBF0" };
  };
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`${done} of ${STEPS.length} steps done.${now ? ` You are on ${STEP_NAME[now]}.` : ""}`}
      className={cn("w-full", className)}
    >
      {STEPS.map((step, index) => {
        const c = colours(states[step]);
        const x = index * TREAD;
        const top = height - 22 - RISE * (index + 1);
        const base = height - 4;
        return (
          <g key={step} strokeLinejoin="round" strokeWidth="0.8" className={climb ? "animate-step-up" : undefined} style={climb ? { animationDelay: `${index * 110}ms` } : undefined}>
            <path d={`M${x} ${top}H${x + TREAD}V${base}H${x}Z`} fill={c.front} stroke={c.front} />
            <path d={`M${x + TREAD} ${top}V${base}`} stroke={onInk ? "#171338" : "#FFFFFF"} strokeOpacity="0.45" strokeWidth="1.4" />
            <path d={`M${x} ${top}l${DEPTH} ${-DEPTH * 0.7}h${TREAD}l${-DEPTH} ${DEPTH * 0.7}Z`} fill={c.top} stroke={c.top} />
            {index === STEPS.length - 1 ? (
              <path d={`M${x + TREAD} ${top}l${DEPTH} ${-DEPTH * 0.7}V${base - DEPTH * 0.7}L${x + TREAD} ${base}Z`} fill={c.side} stroke={c.side} />
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
