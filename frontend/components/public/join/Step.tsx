"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { JOIN_STEPS, firstUnfinished, mayOpen, stepHref, type JoinStep } from "@/lib/join";
import { cn } from "@/lib/utils";
import { useJoin } from "./JoinProvider";

/** Set when a person moves on, so the next page's title takes the focus. A page
 *  opened fresh leaves it alone, and "Skip to the Page" still comes first. */
let moved = false;

export function useMove(): (to: string) => void {
  const router = useRouter();
  return (to) => {
    moved = true;
    router.push(to);
  };
}

/** `card`: on a white card, where it stands beside a larger line. */
export function Heading({ card = false, children }: { card?: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (moved) ref.current?.focus({ preventScroll: true });
    moved = false;
  }, []);
  return (
    <h1 ref={ref} tabIndex={-1} className={cn("font-display font-semibold outline-hidden", card ? "text-[2.125rem] leading-[1.1] tracking-[-0.02em]" : "text-display-md sm:text-display-lg")}>
      {children}
    </h1>
  );
}

/** One narrow column, for a page that asks for something. */
export function Narrow({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto w-full max-w-xl px-4 py-8 sm:px-6 sm:py-14">{children}</div>;
}

export function Lead({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 text-lg leading-relaxed text-content-muted">{children}</p>;
}

/** A link in a line of text, tall enough for a thumb. */
export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-content-brand underline underline-offset-4">{children}</Link>;
}

/** What is only true of the outline. These notes go when the real thing comes. */
export function OutlineNote({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn("rounded-2xl bg-saffron-100 px-4 py-3 text-sm leading-relaxed text-saffron-900", className)}>
      <strong className="font-semibold">In this outline:</strong> {children}
    </p>
  );
}

/** One of the five steps, climbing as a skill's steps do. */
export function Step({ step, title, lead, children }: { step: JoinStep; title: string; lead: string; children: React.ReactNode }) {
  const { j, setBegunAgain } = useJoin();
  const router = useRouter();
  const open = mayOpen(j, step);
  const back = stepHref(firstUnfinished(j));
  const nothingBehind = j.codeSentTo === null;
  useEffect(() => {
    if (open) return;
    if (nothingBehind) setBegunAgain(true);
    router.replace(back);
  }, [open, nothingBehind, back, router, setBegunAgain]);
  if (!open) return <Narrow><p role="status" className="text-content-muted">Going back to where you were.</p></Narrow>;

  const steps = JOIN_STEPS.filter((s) => s.id !== "ready");
  const at = steps.findIndex((s) => s.id === step);
  return (
    <Narrow>
      <div className="mb-5 flex items-end gap-3">
        <span className="flex items-end gap-1" aria-hidden>
          {steps.map((s, i) => (
            <span key={s.id} style={{ height: 10 + i * 4 }} className={cn("w-2.5 rounded-[3px]", i === at ? "bg-saffron-500" : at === -1 || i < at ? "bg-brand-600" : "bg-brand-100")} />
          ))}
        </span>
        <p className="font-semibold leading-none text-content-muted">{at === -1 ? "All five steps done" : `Step ${at + 1} of ${steps.length}: ${steps[at]!.name}`}</p>
      </div>
      <Heading>{title}</Heading>
      <Lead>{lead}</Lead>
      {children}
    </Narrow>
  );
}
