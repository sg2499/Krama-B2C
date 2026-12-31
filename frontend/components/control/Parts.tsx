"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Check, MessageCircleOff, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { buddySwitch, undo, type Entry } from "@/lib/control/record";
import { formatDay } from "@/lib/dates";
import { useControl } from "./ControlStore";
import { Note } from "./Look";

export * from "./Look";
export * from "./Reason";

/** For one thing on a page that another page links straight to: it takes the
 *  focus, once. After a decision the same thing may be drawn again elsewhere. */
export function useArrive(id: string) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (window.location.hash !== `#${id}`) return;
    box.current?.focus({ preventScroll: true });
    box.current?.scrollIntoView();
    window.history.replaceState(null, "", window.location.pathname);
  }, [id]);
  return box;
}

/** Said wherever it changes what the page means, for as long as it is so. */
export function BuddyIsOff({ children }: { children: string }) {
  const { control } = useControl();
  const { choice, entry } = buddySwitch(control);
  if (choice === "on") return null;
  return (
    <Note tone="night" icon={<MessageCircleOff className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />}>
      <p><strong className="font-bold">The Buddy has been off for everyone since {formatDay(entry!.on)}.</strong> {children}</p>
      <Link href="/control/settings/buddy" className="kc-link text-white">Open the Switch</Link>
    </Note>
  );
}

/** The sample child's record is damaged, so something may be missing here. */
export function CantRead() {
  const { view } = useControl();
  if (view.childReadable) return null;
  return (
    <div role="alert">
      <Note tone="night"><strong className="font-bold">The sample child’s record in this browser can’t be read.</strong> Anything written on those screens is missing from these pages.</Note>
    </div>
  );
}

/** What was just done, with the way back beside it. It takes the focus, since
 *  the button that was pressed has usually left the page. */
export type Done = { text: string; entry?: Entry } | null;
export function DoneNote({ done, onUndone }: { done: Done; onUndone: (d: Done) => void }) {
  const { act } = useControl();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (done) box.current?.focus();
  }, [done]);
  if (!done) return null;
  return (
    <div ref={box} tabIndex={-1} role="status" className="kc-done scroll-mt-24">
      <p className="flex min-h-11 flex-1 basis-60 items-center gap-2.5">
        <Check className="h-5 w-5 shrink-0" aria-hidden />
        {done.text}
      </p>
      {done.entry ? (
        <Button variant="secondary" className="rounded-xl" leadingIcon={<Undo2 className="h-4 w-4" />} onClick={() => {
          const id = done.entry!.id;
          onUndone(act((c, today) => undo(c, id, today)) ? { text: "Undone. It is as it was before." } : { text: "That was already undone, in another tab or in Change History." });
        }}>
          Undo
        </Button>
      ) : null}
    </div>
  );
}
