"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { HeartHandshake, Phone } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { isWhole } from "@/lib/places";
import { CALLS, TALK_TO_SOMEONE as WORDS } from "@/lib/plain";
import { cn } from "@/lib/utils";

/** The two numbers, each on a block that makes the call wherever it is pressed.
 *  A child who hears the page is told what each is for, so the blocks have no
 *  other name. */
function Calls({ small = false }: { small?: boolean }) {
  return (
    <div role="group" aria-label="Call for Help" className={cn("k-calls", small && "k-calls-small")}>
      {CALLS.map(({ number, why }, i) => (
        <a key={number} href={`tel:${number}`} className={cn("k-dial", i === 0 && "k-dial-first")}>
          <span className="k-dial-call">
            <Phone className="h-5 w-5" aria-hidden />
            Call
          </span>
          <span className="k-dial-number">{number}</span>
          <span className="k-dial-why">{why}</span>
          {i === CALLS.length - 1 ? <span aria-hidden className="k-dial-end" /> : null}
        </a>
      ))}
    </div>
  );
}

/** How a child reaches a person, on a page of its own. Written by people, with
 *  nothing to type, and nothing is noted when it is opened. */
export function TalkPage() {
  return (
    <section className="on-ink k-night k-under-top k-reach">
      <div className="k-row">
        <div className="k-reach-words">
          <h1 className="k-reach-title">{WORDS.title}</h1>
          <p className="k-reach-ask">{WORDS.ask}</p>
          <p className="k-lead k-reach-tell">{WORDS.tell}</p>
        </div>
        <Calls />
        <div className="k-reach-more">
          <p className="k-lead">{WORDS.noPhone}</p>
          <p className="k-night-soft mt-3">{WORDS.quiet}</p>
        </div>
      </div>
    </section>
  );
}

/** The same words on white: in a window over a page, and in the place of a box a
 *  child was writing in. */
export function TalkWords() {
  return (
    <>
      <p className="text-[1.0625rem] font-bold leading-snug">{WORDS.ask}</p>
      <p className="mt-2 leading-normal">{WORDS.tell}</p>
      <Calls small />
      <p className="mt-4 leading-normal">{WORDS.noPhone}</p>
      <p className="mt-2 text-[0.9375rem] text-content-muted">{WORDS.quiet}</p>
    </>
  );
}

/** Where the Buddy's button would be, for a child who doesn't have the Buddy.
 *  It opens over the page, so an answer half typed is still there after.
 *  `room`: it stands in the bar of a room. `startOpen` is for a child in danger
 *  whose Buddy has just gone. */
export function TalkButton({ room = false, startOpen = false }: { room?: boolean; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const path = usePathname();
  if (path === "/talk-to-someone") return null;
  // Beside a question it stays in the top bar, with its words where they fit. A
  // page that fills the window has an empty corner only on a wider screen, and
  // room for the words later still.
  const whole = isWhole(path);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={WORDS.title}
        className={cn(
          "no-print flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full border border-line-strong bg-surface font-semibold text-content-brand transition-transform duration-200 ease-spring hover:border-brand-400 active:scale-95",
          // A wide screen has an empty corner for it, as wide as this circle. The
          // words come only where the corner is wide enough for them too.
          room
            ? "min-[68rem]:px-5"
            : whole
            ? "min-[92rem]:fixed min-[92rem]:bottom-6 min-[92rem]:right-6 min-[92rem]:z-30 min-[92rem]:h-16 min-[92rem]:min-w-16 min-[92rem]:shadow-panel min-[110rem]:h-14 min-[110rem]:px-6"
            : "xl:fixed xl:bottom-6 xl:right-6 xl:z-30 xl:h-16 xl:min-w-16 xl:shadow-panel xl:focus-visible:outline-brand-500 2xl:h-14 2xl:px-6",
        )}
      >
        <TalkIcon className={cn(room ? null : whole ? "min-[92rem]:h-7 min-[92rem]:w-7 min-[110rem]:h-5 min-[110rem]:w-5" : "xl:h-7 xl:w-7 2xl:h-5 2xl:w-5")} />
        <span className={cn("hidden", room ? "min-[68rem]:inline" : whole ? "min-[110rem]:inline" : "2xl:inline")}>{WORDS.title}</span>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={WORDS.title} look="home">
        <TalkWords />
      </Modal>
    </>
  );
}

export function TalkIcon({ className }: { className?: string }) {
  return <HeartHandshake className={cn("h-5 w-5 shrink-0", className)} aria-hidden />;
}
