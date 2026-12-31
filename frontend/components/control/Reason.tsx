"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Problem, useProblems } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { hasReason, REASON_LENGTH } from "@/lib/reason";
import { cn } from "@/lib/utils";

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
export function ReasonDialog({ title, children, label, hint = NO_NAMES, action, busy, refused, onDone, onClose }: {
  title: string;
  children?: React.ReactNode;
  label: string;
  hint?: string;
  action: string;
  /** It is on its way to the server. */
  busy?: boolean;
  /** What the server said no to. What was typed stays. */
  refused?: React.ReactNode;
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
        {refused}
        <Buttons action={action} busy={busy} onClose={onClose} />
      </form>
    </Modal>
  );
}

export const reasonProblem = (reason: string) => (hasReason(reason) ? null : "Please write a few words here. It can’t be left out.");

/** On a low window they stay in view while the rest goes by above them. */
export function Buttons({ action, busy = false, onClose }: { action: string; busy?: boolean; onClose: () => void }) {
  return (
    <div className="sticky -bottom-7 -mb-7 flex flex-wrap gap-3 bg-surface pb-7 pt-2 sm:-bottom-9 sm:-mb-9 sm:pb-9">
      <Button type="submit" size="desk" loading={busy}>{action}</Button>
      <Button variant="ghost" size="desk" disabled={busy} onClick={onClose}>Cancel</Button>
    </div>
  );
}
