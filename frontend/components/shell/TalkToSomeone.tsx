"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { HeartHandshake } from "lucide-react";
import { CallButtons } from "@/components/buddy/CallButtons";
import { Modal } from "@/components/ui/Modal";
import { isWhole } from "@/lib/places";
import { TALK_TO_SOMEONE as WORDS } from "@/lib/plain";
import { cn } from "@/lib/utils";

/** How a child reaches a person. Written by people, with nothing to type, and
 *  nothing is noted when it is opened. */
export function TalkWords({ className }: { className?: string }) {
  return (
    <div className={cn("leading-relaxed", className)}>
      <p className="font-semibold">{WORDS.ask}</p>
      <p className="mt-3">{WORDS.tell}</p>
      <p className="mt-3">{WORDS.call}</p>
      <CallButtons numbers={["1098", "112"]} className="mt-4" />
      <p className="mt-4">{WORDS.noPhone}</p>
      <p className="mt-4 text-sm text-content-muted">{WORDS.quiet}</p>
    </div>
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
      <Modal open={open} onClose={() => setOpen(false)} title={WORDS.title} size="sm">
        <TalkWords />
      </Modal>
    </>
  );
}

export function TalkIcon({ className }: { className?: string }) {
  return <HeartHandshake className={cn("h-5 w-5 shrink-0", className)} aria-hidden />;
}
