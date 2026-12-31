"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Check, MessageCircleOff, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Problem, useProblems } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { buddySwitch, hasReason, REASON_LENGTH, undo, type Entry } from "@/lib/control/record";
import { formatDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { useControl } from "./ControlStore";
import { Note } from "./Look";

export * from "./Look";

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

/** A few lines to write in, with what is wrong said under it. */
export function Lines({ label, hint, value, onChange, problem }: { label: string; hint?: string; value: string; onChange: (value: string) => void; problem?: string | null }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block font-semibold">{label}</label>
      {hint ? <p id={`${id}-hint`} className="mt-1 text-sm leading-relaxed text-content-muted">{hint}</p> : null}
      <textarea
        id={id}
        rows={3}
        value={value}
        maxLength={REASON_LENGTH}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={problem ? true : undefined}
        aria-describedby={[hint ? `${id}-hint` : "", problem ? `${id}-problem` : ""].join(" ").trim() || undefined}
        className={cn("mt-2 block w-full rounded-2xl border bg-surface px-4 py-3 text-[1.0625rem] leading-normal", problem ? "border-coral-600" : "border-line-field")}
      />
      <Problem id={`${id}-problem`}>{problem}</Problem>
    </div>
  );
}

export const NO_NAMES = "Kept in Change History for good. Leave out names and numbers.";

/** Anything that needs a reason goes through this one box. It can't be left
 *  empty, and nothing happens until the button is pressed. */
export function ReasonDialog({ title, children, label, hint = NO_NAMES, action, onDone, onClose }: {
  title: string;
  children?: React.ReactNode;
  label: string;
  hint?: string;
  action: string;
  onDone: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const { form, problems, clear, check } = useProblems<"reason">();
  return (
    <Modal open onClose={onClose} title={title} look="home">
      <form
        ref={form}
        noValidate
        className="mt-1.5 grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (check({ reason: reasonProblem(reason) })) onDone(reason);
        }}
      >
        {children ? <div className="grid gap-3 leading-relaxed">{children}</div> : null}
        <Lines label={label} hint={hint} value={reason} problem={problems.reason} onChange={(v) => {
          clear("reason");
          setReason(v);
        }} />
        <Buttons action={action} onClose={onClose} />
      </form>
    </Modal>
  );
}

export const reasonProblem = (reason: string) => (hasReason(reason) ? null : "Please write a few words here. It can’t be left out.");

/** On a low window they stay in view while the rest goes by above them. */
export function Buttons({ action, onClose }: { action: string; onClose: () => void }) {
  return (
    <div className="sticky -bottom-7 -mb-7 flex flex-wrap gap-3 bg-surface pb-7 pt-2 sm:-bottom-9 sm:-mb-9 sm:pb-9">
      <Button type="submit" size="desk">{action}</Button>
      <Button variant="ghost" size="desk" onClick={onClose}>Cancel</Button>
    </div>
  );
}
