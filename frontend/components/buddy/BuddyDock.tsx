"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BuddyFace } from "@/components/brand/Buddy";
import { BuddyTalk } from "@/components/buddy/BuddyTalk";
import { useLine } from "@/components/buddy/useLine";
import { TalkButton } from "@/components/shell/TalkToSomeone";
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

/** The Buddy, one tap away on every screen. It sits in the top bar, which stays
 *  in view, so it can never cover something a child wants to press; a wide
 *  screen has an empty corner for it instead. It knows which page the child is
 *  on, and which question. While a check is open its eyes are
 *  closed: it answers a worry and never a sum. A child without the Buddy has
 *  Talk to Someone in the same place. If the Buddy goes in the middle of a
 *  conversation on a day the child has said they are in danger, or before a
 *  message could be answered, that opens by itself. */
export function BuddyDock({ step }: { step?: StepKey }) {
  const onStep = step !== undefined;
  const { mode, openQuestion, chat, withBuddy, dangerToday, unanswered } = useHome();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [visit, setVisit] = useState(0);
  const [from, setFrom] = useState(0);

  // Whether they were writing to it, remembered from just before it went.
  const [talking, setTalking] = useState(false);
  useEffect(() => {
    if (withBuddy) setTalking(open || path === "/buddy");
    else setOpen(false);
  }, [withBuddy, open, path]);

  if (!withBuddy) return <TalkButton startOpen={talking && (dangerToday || unanswered)} />;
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
          "no-print flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-saffron-300 bg-surface transition-transform duration-200 ease-spring active:scale-95",
          // Today's card reaches further to the side than the other pages do.
          path === "/today"
            ? "min-[92rem]:fixed min-[92rem]:bottom-6 min-[92rem]:right-6 min-[92rem]:z-30 min-[92rem]:h-16 min-[92rem]:w-16 min-[92rem]:shadow-panel"
            : "xl:fixed xl:bottom-6 xl:right-6 xl:z-30 xl:h-16 xl:w-16 xl:shadow-panel xl:focus-visible:outline-brand-500",
        )}
        aria-label="Talk to Krama Buddy"
      >
        <BuddyFace mood={mode === "check" ? "waiting" : "ready"} className={cn("h-9 w-9", path === "/today" ? "min-[92rem]:h-12 min-[92rem]:w-12" : "xl:h-12 xl:w-12")} />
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
