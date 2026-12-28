import Image, { type StaticImageData } from "next/image";
import p0 from "@/assets/look/climb-0.webp";
import p1 from "@/assets/look/climb-1.webp";
import p2 from "@/assets/look/climb-2.webp";
import p3 from "@/assets/look/climb-3.webp";
import p4 from "@/assets/look/climb-4.webp";
import p5 from "@/assets/look/climb-5.webp";
import p6 from "@/assets/look/climb-6.webp";
import { CLIMB_LABELS, CLIMB_LIGHT, type Climb as ClimbState } from "@/lib/climb";
import { STEPS, STEP_NAME } from "@/lib/path";
import type { StepKey } from "@/lib/types";
import { cn } from "@/lib/utils";

const PICTURES: readonly StaticImageData[] = [p0, p1, p2, p3, p4, p5, p6];
const spot = ([left, top]: readonly [number, number]) => ({ left: `${left}%`, top: `${top}%` });

/** A name takes two lines when it is two words: a step is only so wide. */
function Name({ step }: { step: StepKey }) {
  return STEP_NAME[step].split(" ").map((word) => <span key={word}>{word}</span>);
}

function Picture({ at, first = false }: { at: number; first?: boolean }) {
  // Already as small as it can be, so it is sent as it is.
  return <Image src={PICTURES[at]!} alt="" unoptimized priority={first} loading={first ? undefined : "eager"} style={{ animationDelay: `${0.5 + at * 0.63}s` }} />;
}

/** For the page around a climb: how far down the light is, so that a phone can
 *  keep it above the card. */
export const lightAt = (climb: ClimbState) => ({ "--k-light": CLIMB_LIGHT[climb.at]![1] / 100 }) as React.CSSProperties;

/** Where this child is on this skill. `where` is the word on the lit step. */
export function Climb({ climb, where }: { climb: ClimbState; where: string }) {
  return (
    <>
      <div role="img" aria-label={climb.said} className="k-climb k-climb-art">
        <Picture at={climb.at} first />
        <span className="k-light" style={spot(CLIMB_LIGHT[climb.at]!)} />
      </div>
      <ol aria-hidden className="k-climb">
        {climb.steps.map(({ step, lit }, i) => {
          const here = climb.now && i === climb.at && where !== "";
          const [left, top] = CLIMB_LABELS[i]!;
          return (
            // With a word above it the name starts a little higher, so that its
            // last line is still on the bright part of the step.
            <li key={step} className={lit ? "k-lit" : undefined} style={spot([left, here ? top - 1.3 : top])}>
              {here ? <span className="k-where">{where}</span> : null}
              <Name step={step} />
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** The front page's: the light goes up once as the page opens, and rests at the
 *  top. No script runs, and with less motion asked for it is simply there. */
export function ClimbOnce() {
  const top = STEPS.length - 1;
  return (
    <>
      <div role="img" aria-label={`Seven steps, going up: ${STEPS.map((s) => STEP_NAME[s]).join(", ")}.`} className="k-climb k-climb-art k-rise">
        {PICTURES.map((_, i) => <Picture key={i} at={i} first={i === 0 || i === top} />)}
        <span className="k-light" style={spot(CLIMB_LIGHT[top]!)} />
      </div>
      <ol aria-hidden className="k-climb k-rise">
        {STEPS.map((step, i) => (
          <li key={step} className="k-lit" style={{ ...spot(CLIMB_LABELS[i]!), animationDelay: `${0.5 + i * 0.63}s` }}>
            <Name step={step} />
          </li>
        ))}
      </ol>
    </>
  );
}
