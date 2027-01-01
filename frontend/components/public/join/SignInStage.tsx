import { Climb, lightAt } from "@/components/path/Climb";
import { climbOf } from "@/lib/climb";
import { STEPS } from "@/lib/path";
import type { StepKey } from "@/lib/types";

/** A climb part of the way up. It is nobody's own, so it says only what the
 *  heading beside it says. */
const SOMEWHERE = {
  ...climbOf(Object.fromEntries(STEPS.map((s, i) => [s, i < 2 ? "done" : "later"])) as Record<StepKey, "done" | "later">),
  at: 2,
  said: "Seven steps, with a light on the third.",
};
const PICTURE = { ...SOMEWHERE, steps: SOMEWHERE.steps.map((s, i) => ({ ...s, lit: i <= SOMEWHERE.at })) };

/** Where a child signs in, and where a parent chooses a new password: a place on
 *  the steps, and one white card. `say` is the large line: never "saved" where
 *  something may not be. */
export function SignInStage({ children, foot, say = ["Your place is", "saved."] }: { children: React.ReactNode; foot?: React.ReactNode; say?: readonly [string, string] }) {
  return (
    <div className="k-night k-stage k-under-top k-signing" style={lightAt(PICTURE)}>
      <div className="k-stage-climb"><Climb climb={PICTURE} where="" /></div>
      <div className="k-row">
        <p className="k-stage-words k-display">
          {say[0]} <span className="k-goldword">{say[1]}</span>
        </p>
        <div className="k-stage-card k-sheet">
          <div className="k-card-in">{children}</div>
          {foot ? <div className="k-card-foot text-[0.9375rem] text-content-muted">{foot}</div> : null}
        </div>
      </div>
    </div>
  );
}
