"use client";

import { useId, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { Problem, useProblems } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { applyChange, forEveryone, trialOf, tryChange, undo, type Setting } from "@/lib/control/record";
import { formatDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { useControl } from "./ControlStore";
import { Buttons, Lines, NO_NAMES, panel, reasonProblem, ReasonDialog, Tag, useArrive, type Done } from "./Parts";

/** Said on every page of settings, so nobody waits for a child's screen to
 *  change. The Buddy's switch is the one that really works. */
export function NotFollowedYet() {
  return <p className="mb-6 rounded-2xl border border-saffron-300 bg-saffron-100 px-5 py-3.5 leading-relaxed text-saffron-900">In this outline the child’s screens don’t follow these yet. A change is recorded here, and nothing else happens.</p>;
}

/** Before and after, side by side, before anything is decided. */
function Sides({ before, after }: { before: string; after: string | null }) {
  const box = "min-w-0 rounded-xl border px-4 py-3";
  return (
    <dl className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 leading-snug">
      <div className={cn(box, "border-ink-200")}><dt className="text-sm text-content-muted">Now</dt><dd className="mt-0.5 font-semibold">{before}</dd></div>
      <ArrowRight className="h-4 w-4 text-content-subtle" aria-hidden />
      <div className={cn(box, after ? "border-brand-700" : "border-dashed border-line-field")}><dt className="text-sm text-content-muted">After</dt><dd className="mt-0.5 font-semibold">{after ?? "Not chosen"}</dd></div>
    </dl>
  );
}

/** One setting: what everyone has now, what is being tried, and the one way to
 *  change it. Test families first, then everyone. */
export function SettingCard({ setting, onDone, title = true, children }: { setting: Setting; onDone: (d: Done) => void; title?: boolean; children?: React.ReactNode }) {
  const { control, act } = useControl();
  const [asking, setAsking] = useState<"change" | "use" | null>(null);
  const box = useArrive(setting.id);
  const now = forEveryone(control, setting);
  const trial = trialOf(control, setting);
  // Nothing here can be chosen, and here is why.
  const others = setting.options.filter((o) => o !== now);
  const refused = others.length > 0 && others.every((o) => setting.refuse?.(o)) ? setting.refuse!(others[0]!) : null;
  const close = () => setAsking(null);
  return (
    <article ref={box} id={setting.id} tabIndex={-1} aria-label={setting.name} className={cn(panel, "scroll-mt-20 p-5 lg:scroll-mt-6")}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-6">
        <div>
          {title ? <h3 className="font-semibold">{setting.name}</h3> : null}
          <p className={cn("font-display text-xl font-semibold", title && "mt-1")}><span className="sr-only">Now: </span>{now}</p>
        </div>
        {trial || refused ? null : <Button variant="secondary" aria-label={`Change: ${setting.name}`} onClick={() => setAsking("change")}>Change</Button>}
        <div className="col-span-2">
          <p className="mt-1.5 leading-relaxed text-content-muted">{setting.line}</p>
          {refused ? <p className="mt-2 leading-relaxed">{refused}</p> : null}
        </div>
      </div>
      {children}
      {trial ? (
        <div className="mt-4 rounded-xl border border-saffron-300 bg-saffron-100 p-4 leading-relaxed text-saffron-900">
          <p><strong className="font-semibold">On the test families: {trial.after}</strong>, since {formatDay(trial.on)}. For everyone else: {now}.</p>
          <p className="mt-1 [overflow-wrap:anywhere]">Written: {trial.reason}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button onClick={() => setAsking("use")}>Use It for Everyone</Button>
            <Button variant="secondary" onClick={() => onDone(act((c, today) => undo(c, trial.id, today)) ? { text: "Stopped. Test families are back to what everyone has." } : { text: "That was already done, in another tab." })}>Stop Trying</Button>
          </div>
        </div>
      ) : null}

      {asking === "change" && !trial ? (
        <ChangeDialog setting={setting} now={now} onClose={close} onDone={(to, reason) => {
          const entry = act((c, today) => tryChange(c, setting, to, reason, today));
          onDone(entry ? { text: `Being tried on the test families: ${to}.`, entry } : { text: "This was already being changed, in another tab." });
          close();
        }} />
      ) : null}
      {asking === "use" && trial ? (
        <ReasonDialog title="Use It for Everyone" label="What Did the Test Families Show?" action="Use It for Everyone" onClose={close} onDone={(reason) => {
          const entry = act((c, today) => applyChange(c, setting, trial.id, reason, today));
          onDone(entry ? { text: `For everyone now: ${trial.after}.`, entry } : { text: "That was already done, in another tab." });
          close();
        }}>
          <p className="font-semibold">{setting.name}</p>
          <Sides before={now} after={trial.after} />
          <Also setting={setting} />
        </ReasonDialog>
      ) : null}
    </article>
  );
}

function Also({ setting }: { setting: Setting }) {
  if (!setting.also) return null;
  return (
    <div>
      <p className="font-semibold">What Has to Change With It</p>
      <ul className="mt-1.5 grid list-disc gap-1.5 pl-5 marker:text-saffron-600">{setting.also.map((x) => <li key={x}>{x}</li>)}</ul>
    </div>
  );
}

function ChangeDialog({ setting, now, onDone, onClose }: { setting: Setting; now: string; onDone: (to: string, reason: string) => void; onClose: () => void }) {
  const options = setting.options.filter((o) => o !== now && !setting.refuse?.(o));
  // With one other choice there is nothing to choose.
  const [to, setTo] = useState<string | null>(options.length === 1 ? options[0]! : null);
  const [reason, setReason] = useState("");
  const { form, problems, clear, check } = useProblems<"to" | "reason">();
  const id = useId();
  return (
    <Modal open onClose={onClose} title="Change a Setting" size="sm">
      <form
        ref={form}
        noValidate
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (check({ to: to ? null : "Please choose what it changes to.", reason: reasonProblem(reason) }) && to) onDone(to, reason);
        }}
      >
        <p className="font-semibold">{setting.name}</p>
        {options.length > 1 ? (
          <div role="radiogroup" aria-label="Change It To" aria-invalid={problems.to ? true : undefined} aria-describedby={problems.to ? id : undefined}>
            <ChoiceChips legend="Change It To" name={`${setting.id}-to`} options={options.map((o) => ({ value: o, label: o }))} selected={to ? [to] : []} onToggle={(o) => {
              clear("to");
              setTo(o);
            }} />
            <Problem id={id}>{problems.to}</Problem>
          </div>
        ) : null}
        <Sides before={now} after={to} />
        <Also setting={setting} />
        <Lines label="Why Change It?" hint={NO_NAMES} value={reason} problem={problems.reason} onChange={(v) => {
          clear("reason");
          setReason(v);
        }} />
        <Buttons action="Try It on Test Families" onClose={onClose} />
      </form>
    </Modal>
  );
}

/** A row of what is settled, with no way to change it here. */
export function Settled({ rows }: { rows: readonly { name: string; line: React.ReactNode; tag?: string }[] }) {
  return (
    <dl className={cn(panel, "overflow-hidden")}>
      {rows.map(({ name, line, tag }) => (
        <div key={name} className="border-b border-ink-200 px-5 py-4 leading-relaxed last:border-b-0 sm:grid sm:grid-cols-[13rem_1fr] sm:gap-5">
          <dt className="font-semibold">{name}</dt>
          <dd className="mt-1 sm:mt-0">{tag ? <span className="mb-1.5 block"><Tag tone="waiting">{tag}</Tag></span> : null}{line}</dd>
        </div>
      ))}
    </dl>
  );
}
