import { Climb } from "@/components/path/Climb";
import { climbOf } from "@/lib/climb";
import type { StepState } from "@/lib/path";
import type { StepKey } from "@/lib/types";

/** The one big moment of a skill: the whole climb is lit and the light is at the
 *  top. Shown once, when the second check is passed. */
export function MasteredMoment({ title, states }: { title: string; states: Record<StepKey, StepState> }) {
  return (
    <section className="k-moment">
      <div className="relative z-2">
        <h1 className="k-display k-moment-title">
          <span className="k-goldword">Mastered</span>
        </h1>
        <p className="mt-2 text-lg font-semibold sm:text-xl">{title}</p>
      </div>
      <Climb climb={climbOf(states)} where="" />
    </section>
  );
}
