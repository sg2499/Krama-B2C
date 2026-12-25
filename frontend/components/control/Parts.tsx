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

/** The parts every Control page is made of. Quieter and closer together than a
 *  child's page: one person reads these to get through work. */
export function Head({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="font-display text-display-md font-semibold">{title}</h1>
      {children ? <div className="mt-1.5 max-w-prose leading-relaxed text-content-muted">{children}</div> : null}
    </div>
  );
}

export function Section({ title, count, children, className }: { title: string; count?: number; children: React.ReactNode; className?: string }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("mt-9", className)}>
      <h2 id={id} className="mb-3 font-display text-display-sm font-semibold">
        {title}
        {count === undefined ? null : <>{" "}<span className="ml-1 font-sans text-base font-semibold tabular-nums text-content-muted">{count}</span></>}
      </h2>
      {children}
    </section>
  );
}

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

export const panel = "rounded-2xl border border-ink-200 bg-surface";

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className={cn(panel, "px-5 py-4 leading-relaxed text-content-muted")}>{children}</p>;
}

export function Tag({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "waiting" | "dark" }) {
  return <span className={cn("inline-flex min-h-7 items-center rounded-full px-3 text-xs font-semibold", tone === "waiting" ? "bg-saffron-100 text-saffron-900" : tone === "dark" ? "bg-ink-900 text-white" : "bg-ink-100 text-ink-800")}>{children}</span>;
}

/** Said wherever it changes what the page means, for as long as it is so. */
export function BuddyIsOff({ children }: { children: string }) {
  const { control } = useControl();
  const { choice, entry } = buddySwitch(control);
  if (choice === "on") return null;
  return (
    <div className="mb-6 flex items-start gap-3 rounded-2xl border-2 border-ink-900 bg-surface px-5 py-3.5 leading-relaxed">
      <MessageCircleOff className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div>
        <p><strong className="font-semibold">The Buddy has been off for everyone since {formatDay(entry!.on)}.</strong> {children}</p>
        <Link href="/control/settings/buddy" className="inline-flex min-h-11 items-center font-semibold text-content-brand underline underline-offset-4">Open the Switch</Link>
      </div>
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
    <div ref={box} tabIndex={-1} role="status" className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-jade-300 bg-jade-50 py-2 pl-5 pr-2 outline-hidden">
      <p className="flex min-h-11 flex-1 basis-60 items-center gap-2.5 font-semibold text-jade-900">
        <Check className="h-5 w-5 shrink-0" aria-hidden />
        {done.text}
      </p>
      {done.entry ? (
        <Button variant="secondary" leadingIcon={<Undo2 className="h-4 w-4" />} onClick={() => {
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
        className={cn("mt-2 block w-full rounded-2xl border bg-surface px-4 py-3 text-base leading-relaxed", problem ? "border-coral-600" : "border-line-field")}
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
    <Modal open onClose={onClose} title={title} size="sm">
      <form
        ref={form}
        noValidate
        className="grid gap-5"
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

export function Buttons({ action, onClose }: { action: string; onClose: () => void }) {
  return (
    <div className="flex flex-wrap gap-3">
      <Button type="submit">{action}</Button>
      <Button variant="ghost" onClick={onClose}>Cancel</Button>
    </div>
  );
}
