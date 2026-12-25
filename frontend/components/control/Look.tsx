"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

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

export const panel = "rounded-2xl border border-ink-200 bg-surface";

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className={cn(panel, "px-5 py-4 leading-relaxed text-content-muted")}>{children}</p>;
}

export function Tag({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "waiting" | "dark" }) {
  return <span className={cn("inline-flex min-h-7 items-center rounded-full px-3 text-xs font-semibold", tone === "waiting" ? "bg-saffron-100 text-saffron-900" : tone === "dark" ? "bg-ink-900 text-white" : "bg-ink-100 text-ink-800")}>{children}</span>;
}
