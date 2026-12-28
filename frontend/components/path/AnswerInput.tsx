"use client";

import { Check, X } from "lucide-react";
import { MEASURE_UNITS, OVER_ZERO, isMeasured } from "@/lib/sampleMarking";
import { Maths } from "./Maths";
import type { Question } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The place an answer goes: four choices, a top and a bottom number, or a
 *  number with its unit chosen, so nobody has to find "²" on a phone. */
export function AnswerInput({
  question,
  value,
  onChange,
  disabled = false,
  crossed = [],
  right = false,
}: {
  question: Question;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** Choices already tried and found wrong. */
  crossed?: string[];
  /** The answer on the screen has been marked right. */
  right?: boolean;
}) {
  if (question.kind === "choice")
    return (
      <fieldset disabled={disabled} className="k-choices grid gap-3">
        <legend className="sr-only">Choose one answer</legend>
        {question.choices!.map((choice) => {
          const on = value === choice.id;
          const out = crossed.includes(choice.id);
          return (
            <label
              key={choice.id}
              className={cn(
                "flex min-h-14 items-center gap-3.5 rounded-2xl border bg-surface px-4 py-3 text-base leading-snug transition-colors sm:text-lg",
                "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-500",
                on && right ? "border-jade-600 bg-jade-50 font-semibold ring-1 ring-jade-600" : on ? "border-brand-600 bg-surface-brand ring-1 ring-brand-600" : "border-line-field",
                out ? "border-line bg-surface-brand text-content-subtle line-through" : !disabled && "cursor-pointer hover:border-brand-500",
              )}
            >
              <input
                type="radio"
                name={question.id}
                value={choice.id}
                checked={on}
                disabled={out}
                onChange={() => onChange(choice.id)}
                className="peer sr-only"
              />
              <span
                aria-hidden
                className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2", on && right ? "border-jade-600 bg-jade-600 text-white" : out ? "border-content-subtle bg-content-subtle text-white" : on ? "border-brand-700" : "border-line-field")}
              >
                {on && right ? <Check className="h-4 w-4" /> : out ? <X className="h-4 w-4" /> : on ? <span className="h-3 w-3 rounded-full bg-brand-700" /> : null}
              </span>
              <span>
                <Maths>{choice.text}</Maths>
              </span>
            </label>
          );
        })}
      </fieldset>
    );

  if (question.kind === "measure") {
    const [number = "", unit = ""] = value.split(" ");
    return (
      <fieldset disabled={disabled}>
        <legend className="sr-only">Write a number and choose its unit</legend>
        <div className="flex flex-wrap items-center gap-3">
          <label>
            <span className="sr-only">Number</span>
            <input
              inputMode="numeric"
              autoComplete="off"
              value={number}
              onChange={(e) => onChange(`${e.target.value.replace(/\D/g, "").slice(0, 5)} ${unit}`)}
              className="h-16 w-32 rounded-2xl border border-line-field bg-surface text-center font-display text-3xl font-semibold tabular-nums disabled:opacity-70"
            />
          </label>
          <div className="flex gap-2">
            {MEASURE_UNITS.map((u) => (
              <label
                key={u}
                className={cn(
                  "flex h-16 min-w-16 items-center justify-center rounded-2xl border bg-surface px-4 text-xl font-semibold",
                  "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-500",
                  unit === u ? "border-brand-600 bg-surface-brand ring-1 ring-brand-600" : "border-line-field",
                  !disabled && "cursor-pointer hover:border-brand-500",
                )}
              >
                <input type="radio" name={`${question.id}-unit`} value={u} checked={unit === u} onChange={() => onChange(`${number} ${u}`)} className="sr-only" />
                {u}
              </label>
            ))}
          </div>
        </div>
      </fieldset>
    );
  }

  const [top = "", bottom = ""] = value.split("/");
  const box = (which: "top" | "bottom", current: string) => (
    <label className="block">
      <span className="sr-only">{which === "top" ? "Top number" : "Bottom number"}</span>
      <input
        inputMode="numeric"
        autoComplete="off"
        disabled={disabled}
        value={current}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
          onChange(which === "top" ? `${digits}/${bottom}` : `${top}/${digits}`);
        }}
        className="h-16 w-28 rounded-2xl border border-line-field bg-surface text-center font-display text-3xl font-semibold tabular-nums disabled:opacity-70"
      />
    </label>
  );
  return (
    <fieldset className="inline-grid justify-items-center gap-2.5">
      <legend className="sr-only">Write your fraction</legend>
      {box("top", top)}
      <span aria-hidden className="h-1 w-32 rounded-full bg-content" />
      {box("bottom", bottom)}
    </fieldset>
  );
}

/** Said when an answer can't be a fraction at all. Nothing is marked or saved. */
export function NotYetAnAnswer({ show, message = OVER_ZERO }: { show: boolean; message?: string }) {
  return (
    <p role="status" className={cn("leading-relaxed", show && "mt-5 rounded-3xl border border-saffron-300 bg-surface-accent p-4 sm:p-5")}>
      {show ? message : null}
    </p>
  );
}

export function isAnswered(question: Question, value: string): boolean {
  if (question.kind === "measure") return isMeasured(value);
  return question.kind === "choice" ? value !== "" : /^\d+\/\d+$/.test(value);
}
