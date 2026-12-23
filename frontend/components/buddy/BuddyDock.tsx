"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BuddyFace } from "@/components/brand/Buddy";
import { BuddyTalk } from "@/components/buddy/BuddyTalk";
import { useLine } from "@/components/buddy/useLine";
import { Modal } from "@/components/ui/Modal";
import { BUDDY_BESIDE_CHECKS } from "@/lib/buddy";
import type { Place } from "@/lib/chips";
import type { Moment } from "@/lib/lines";
import { CHILD } from "@/lib/sample/family";
import { useHome } from "@/lib/store";
import type { StepKey } from "@/lib/types";
import { cn } from "@/lib/utils";

const HELLO: Record<Place, Moment> = {
  today: "hello-today",
  learn: "hello-learn",
  step: "hello-step",
  question: "hello-question",
  start: "hello-start",
  check: "hello-check",
  progress: "hello-progress",
  any: "hello-any",
};

/** The Buddy, one tap away in the same corner of every screen. It knows which
 *  page the child is on, and which question. While a check is open its eyes are
 *  closed: it answers a worry and never a sum. */
export function BuddyDock({ step }: { step?: StepKey }) {
  const onStep = step !== undefined;
  const { mode, openQuestion, chat } = useHome();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [visit, setVisit] = useState(0);
  const [from, setFrom] = useState(0);

  if (path === "/buddy" || (mode === "check" && !BUDDY_BESIDE_CHECKS)) return null;

  const starts = (...prefixes: string[]) => prefixes.some((p) => path === p || path.startsWith(`${p}/`));
  const place: Place =
    mode === "check" ? "check" : onStep && openQuestion ? (openQuestion.step === "start" ? "start" : "question") : onStep && step !== "learn" ? "step" : starts("/today", "/plan") ? "today" : starts("/learn", "/skill", "/lesson", "/recovery", "/step") ? "learn" : starts("/progress", "/proof") ? "progress" : "any";

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFrom(chat.length);
          setVisit(visit + 1);
          setOpen(true);
        }}
        className={cn(
          "no-print fixed right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full border border-saffron-300 bg-surface shadow-panel transition-transform duration-200 ease-spring active:scale-95 md:bottom-6 md:right-6 md:h-16 md:w-16",
          onStep ? "bottom-5" : "bottom-[5.25rem]",
        )}
        aria-label="Talk to Krama Buddy"
      >
        <BuddyFace mood={mode === "check" ? "waiting" : "ready"} className="h-10 w-10 md:h-12 md:w-12" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Krama Buddy" size="sm">
        <Panel key={visit} place={place} from={from} visit={visit} onLeave={() => setOpen(false)} />
      </Modal>
    </>
  );
}

function Panel({ place, from, visit, onLeave }: { place: Place; from: number; visit: number; onLeave: () => void }) {
  const { mode, chat } = useHome();
  const path = usePathname();
  const hello = useLine(HELLO[place], `panel:${path}:${visit}`, { name: CHILD.firstName });
  return (
    <>
      <BuddyTalk place={place} hello={hello} from={from} sticky="-bottom-6 -mx-2 bg-surface px-2 pb-5 sm:-bottom-7" />
      {mode !== "check" && chat.length > 0 ? (
        <p className="text-center text-sm">
          <Link href="/buddy" onClick={onLeave} className="inline-flex min-h-11 items-center font-semibold text-content-brand underline-offset-4 hover:underline">
            See All Our Messages
          </Link>
        </p>
      ) : null}
    </>
  );
}
