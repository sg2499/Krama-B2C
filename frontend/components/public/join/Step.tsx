"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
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

/** The title of a page here. On a white card it stands beside a larger line. */
export function Heading({ className = "font-display text-[2.125rem] font-semibold leading-[1.1] tracking-[-0.02em] [overflow-wrap:anywhere]", children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (moved) ref.current?.focus({ preventScroll: true });
    moved = false;
  }, []);
  return <h1 ref={ref} tabIndex={-1} className={cn("outline-hidden", className)}>{children}</h1>;
}

/** The line under a title on a white card. */
export function Lead({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 leading-relaxed text-content-muted [overflow-wrap:anywhere]">{children}</p>;
}

/** A link in a line of text, tall enough for a thumb. */
export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-content-brand underline underline-offset-4">{children}</Link>;
}

/** What is only true of the outline. These notes go when the real thing comes. */
export function OutlineNote({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn("rounded-2xl bg-saffron-100 px-4 py-3 text-sm leading-relaxed text-saffron-900 [overflow-wrap:anywhere]", className)}>
      <strong className="font-semibold">In this outline:</strong> {children}
    </p>
  );
}

/** The way back beside the way on: under it on a phone, with no box of its own. */
export const BACK = "k-back max-md:border-transparent max-md:bg-transparent";

const FIVE = JOIN_STEPS.filter((s) => s.id !== "ready");
const rise = (i: number) => ({ "--i": i }) as React.CSSProperties;

/** One of the five steps: its place on the climb, and one white card. `foot` is
 *  the pale end of the card. */
export function Step({ step, title, lead, foot, children }: { step: JoinStep; title: string; lead: string; foot?: React.ReactNode; children: React.ReactNode }) {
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
  if (!open)
    return (
      <div className="k-night k-under-top k-join">
        <div className="k-row"><p role="status" className="k-join-words k-night-soft">Going back to where you were.</p></div>
      </div>
    );

  // After the last step all five are done, and the light rests on the last.
  const at = step === "ready" ? FIVE.length : FIVE.findIndex((s) => s.id === step);
  const light = Math.min(at, FIVE.length - 1);
  const block = (i: number) => cn(i <= at && "k-lit", i === light && "k-on");
  return (
    <div className="k-night k-under-top k-join">
      <div className="k-row">
        <div className="k-join-words">
          <div className="k-join-at">
            <span aria-hidden className="k-flight-small k-five-small">
              {FIVE.map((s, i) => (
                <i key={s.id} style={rise(i)} className={block(i)}>{i === light ? <span className="k-ball" /> : null}</i>
              ))}
            </span>
            <p>{at === FIVE.length ? "All five steps done" : `Step ${at + 1} of ${FIVE.length}: ${FIVE[at]!.name}`}</p>
          </div>
          <Heading className={cn("k-join-title", title.length > 32 && "k-join-title-long")}>{title}</Heading>
          <p className="k-lead k-night-soft k-join-lead">{lead}</p>
          <ol aria-label="The Five Steps" className="k-five">
            {FIVE.map((s, i) => (
              <li key={s.id} style={rise(i)} aria-current={i === at ? "step" : undefined} className={cn("k-block", block(i))}>
                {i === light ? <span aria-hidden className="k-ball" /> : i < at ? <Check aria-hidden className="k-tick" strokeWidth={3} /> : null}
                <span className="k-block-name">
                  {s.name}
                  {i < at ? <span className="sr-only"> (Done)</span> : null}
                </span>
              </li>
            ))}
          </ol>
        </div>
        <div className="k-join-card k-sheet">
          <div className="k-join-in">{children}</div>
          {foot ? <div className="k-join-foot">{foot}</div> : null}
        </div>
      </div>
    </div>
  );
}
