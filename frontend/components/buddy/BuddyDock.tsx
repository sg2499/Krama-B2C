"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BuddyFace, BuddyLarge, type LargeMood } from "@/components/brand/Buddy";
import { BuddyTalk } from "@/components/buddy/BuddyTalk";
import { useLine } from "@/components/buddy/useLine";
import { TalkButton } from "@/components/shell/TalkToSomeone";
import { Modal } from "@/components/ui/Modal";
import { BUDDY_BESIDE_CHECKS, helplines, pictureOf } from "@/lib/buddy";
import type { Place } from "@/lib/chips";
import type { Moment } from "@/lib/lines";
import { isWhole, skillIn } from "@/lib/places";
import { findSkill } from "@/lib/sample/course";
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

/** Whether a child can talk to the Buddy from here. One rule, for the round
 *  button and for the words beside a question. On Talk to Someone it steps back:
 *  a smile has no place beside 1098, and its own page is in the menu. */
function useBuddyHere(): boolean {
  const { mode, withBuddy } = useHome();
  const path = usePathname();
  return withBuddy && !["/buddy", "/talk-to-someone"].includes(path) && (mode !== "check" || BUDDY_BESIDE_CHECKS);
}

const Ask = createContext<{ asked: number; ask: () => void } | null>(null);

/** Around a page that has its own words for opening the Buddy. */
export function BuddyWithin({ children }: { children: React.ReactNode }) {
  const [asked, setAsked] = useState(0);
  const ask = useCallback(() => setAsked((n) => n + 1), []);
  return <Ask value={{ asked, ask }}>{children}</Ask>;
}

/** Opens the same Buddy as the round button does. */
export function TalkToBuddy({ className }: { className?: string }) {
  const within = useContext(Ask);
  const here = useBuddyHere();
  return here && within ? (
    <button type="button" onClick={within.ask} className={className}>
      Talk to Krama Buddy
    </button>
  ) : null;
}

/** The Buddy, one tap away on every screen. It sits in the top bar, which stays
 *  in view, so it can never cover something a child wants to press; a wide
 *  screen has an empty corner for it instead, or beside a question the words
 *  above. It knows which page the child is
 *  on, and which question. While a check is open its eyes are
 *  closed: it answers a worry and never a sum. A child without the Buddy has
 *  Talk to Someone in the same place. If the Buddy goes in the middle of a
 *  conversation on a day the child has said they are in danger, or before a
 *  message could be answered, that opens by itself.
 *
 *  `room`: it stands in the bar of a room, not in the bar of a page. The frame
 *  says so, because the same address can show either. */
export function BuddyDock({ step, room = false }: { step?: StepKey; room?: boolean }) {
  const onStep = step !== undefined;
  const { mode, openQuestion, chat, withBuddy, dangerToday, unanswered } = useHome();
  const path = usePathname();
  const here = useBuddyHere();
  const asked = useContext(Ask)?.asked ?? 0;
  const [open, setOpen] = useState(false);
  const [visit, setVisit] = useState(0);
  const [from, setFrom] = useState(0);
  // With a number to call waiting, what was said is open with it, as on its page.
  const [before, setBefore] = useState(false);
  const [heard, setHeard] = useState(asked);
  const numbers = helplines(chat, dangerToday);
  const openIt = () => {
    setFrom(chat.length);
    setBefore(numbers.length > 0);
    setVisit(visit + 1);
    setOpen(true);
  };
  if (asked !== heard) {
    setHeard(asked);
    openIt();
  }

  // Whether they were writing to it, remembered from just before it went.
  const [talking, setTalking] = useState(false);
  useEffect(() => {
    if (withBuddy) setTalking(open || path === "/buddy");
    else setOpen(false);
  }, [withBuddy, open, path]);

  if (!withBuddy) return <TalkButton room={room} startOpen={talking && (dangerToday || unanswered)} />;
  if (!here) return null;

  const picture = pictureOf(numbers, mode === "check", chat.length > from);
  const starts = (...prefixes: string[]) => prefixes.some((p) => path === p || path.startsWith(`${p}/`));
  const place: Place =
    mode === "check" ? "check" : onStep && openQuestion ? (openQuestion.step === "start" ? "start" : "question") : onStep && step !== "learn" ? "step" : starts("/today", "/plan") ? "today" : starts("/learn", "/skill", "/lesson", "/recovery", "/step") ? "learn" : starts("/progress", "/proof") ? "progress" : "any";

  return (
    <>
      <button
        type="button"
        onClick={openIt}
        className={cn(
          "no-print flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-saffron-300 bg-surface transition-transform duration-200 ease-spring active:scale-95",
          // A page that fills the window reaches further to the side than the others.
          room
            ? "min-[68rem]:hidden"
            : isWhole(path)
            ? "min-[92rem]:fixed min-[92rem]:bottom-6 min-[92rem]:right-6 min-[92rem]:z-30 min-[92rem]:h-16 min-[92rem]:w-16 min-[92rem]:shadow-panel"
            : "xl:fixed xl:bottom-6 xl:right-6 xl:z-30 xl:h-16 xl:w-16 xl:shadow-panel xl:focus-visible:outline-brand-500",
        )}
        aria-label="Talk to Krama Buddy"
      >
        <BuddyFace mood={mode === "check" ? "waiting" : "ready"} className={cn("h-9 w-9", room ? null : isWhole(path) ? "min-[92rem]:h-12 min-[92rem]:w-12" : "xl:h-12 xl:w-12")} />
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        look="side"
        title={
          <span className="flex items-center gap-3">
            {picture === "small" ? <BuddyFace mood={mode === "check" ? "waiting" : "ready"} className="-my-1 h-14 w-14 sm:h-18 sm:w-18" /> : null}
            Krama Buddy
          </span>
        }
      >
        <Panel key={visit} place={place} from={from} visit={visit} before={before} large={picture === "large"} onLeave={() => setOpen(false)} />
      </Modal>
    </>
  );
}

const FACES: readonly LargeMood[] = ["ready"];

function Panel({ place, from, visit, before, large, onLeave }: { place: Place; from: number; visit: number; before: boolean; large: boolean; onLeave: () => void }) {
  const { mode, chat } = useHome();
  const path = usePathname();
  const hello = useLine(HELLO[place], `panel:${path}:${visit}`, { name: CHILD.firstName });
  return (
    <BuddyTalk
      place={place}
      hello={hello}
      from={from}
      before={before}
      canAsk={findSkill(skillIn(path) ?? "")?.skill.content?.canAsk}
      inWindow
      picture={large ? <BuddyLarge mood="ready" moods={FACES} className="k-window-face" /> : null}
      foot={
        mode !== "check" && chat.length > 0 ? (
          <Link href="/buddy#before" onClick={onLeave} className="k-window-all">
            See All Our Messages
          </Link>
        ) : null
      }
    />
  );
}
