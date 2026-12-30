"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = Omit<React.ComponentProps<"input">, "id" | "name" | "onChange" | "value"> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Said under the label, before anything is typed. */
  hint?: React.ReactNode;
  problem?: string | null;
  /** Something that sits at the right end of the box. */
  end?: React.ReactNode;
  /** Taller, with larger letters, on the white cards of the new look. */
  tall?: boolean;
};

/**
 * One box to type in, with its label, a hint and, when needed, what is wrong.
 * It takes no `name`: a form sent before the page's own script has loaded would
 * otherwise put what was typed, a password included, in the page's address.
 */
export function Field({ label, value, onChange, hint, problem, end, tall = false, className, ...input }: Props) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className={cn("block font-semibold", tall && "text-[1.0625rem]")}>{label}</label>
      {hint ? <p id={`${id}-hint`} className={tall ? "mt-0.5 text-[0.9375rem] leading-snug text-content-muted" : "mt-1 text-sm leading-relaxed text-content-muted"}>{hint}</p> : null}
      <div className={tall ? "relative mt-1.5" : "relative mt-2"}>
        <input
          {...input}
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={problem ? true : undefined}
          aria-describedby={[hint ? `${id}-hint` : "", problem ? `${id}-problem` : ""].join(" ").trim() || undefined}
          className={cn("w-full scroll-mt-24 rounded-2xl border bg-surface", tall ? "k-box px-[1.125rem] text-[1.125rem] font-medium" : "h-12 px-4 text-base", end ? "pr-24" : "", problem ? "border-coral-600" : "border-line-field")}
        />
        {end}
      </div>
      <Problem id={`${id}-problem`}>{problem}</Problem>
    </div>
  );
}

export function Problem({ id, children }: { id: string; children?: string | null }) {
  return children ? <p id={id} className="mt-2 text-sm font-semibold leading-relaxed text-coral-700">{children}</p> : null;
}

/** A password, hidden until the person asks to see it. */
export function PasswordField(props: Omit<Props, "end" | "type">) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <Field
      {...props}
      type={shown ? "text" : "password"}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      end={
        <button
          type="button"
          onClick={() => setShown(!shown)}
          aria-label={shown ? "Hide the Password" : "Show the Password"}
          className="absolute inset-y-0.5 right-0.5 inline-flex min-w-20 items-center justify-center gap-1.5 rounded-[0.875rem] text-sm font-semibold text-content-brand hover:bg-surface-brand"
        >
          <Icon className="h-4 w-4" aria-hidden />
          {shown ? "Hide" : "Show"}
        </button>
      }
    />
  );
}

/** What is wrong with each box, said when the button is pressed. The first one
 *  takes the focus, and each message goes as soon as its box is changed. */
export function useProblems<K extends string>() {
  const form = useRef<HTMLFormElement>(null);
  const [problems, setProblems] = useState<Partial<Record<K, string | null>>>({});
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!tries) return;
    const wrong = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    (wrong?.matches("input, select, textarea") ? wrong : wrong?.querySelector("input"))?.focus();
    // A hidden radio button takes the focus without bringing its question into view.
    if (wrong && !wrong.matches("input, select, textarea")) wrong.scrollIntoView({ block: "nearest" });
  }, [tries]);
  return {
    form,
    problems,
    clear: (key: K) => setProblems((p) => (p[key] ? { ...p, [key]: null } : p)),
    /** True when nothing is wrong. */
    check: (found: Record<K, string | null>) => {
      setProblems(found);
      setTries((n) => n + 1);
      return Object.values(found).every((x) => x === null);
    },
  };
}
