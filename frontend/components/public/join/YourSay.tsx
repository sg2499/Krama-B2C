"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { DraftNote, LAWYER } from "@/components/public/Prose";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Problem, useProblems } from "@/components/ui/Field";
import { agree, setConsent, stepHref, type Consent } from "@/lib/join";
import { cn } from "@/lib/utils";
import { BUDDY_FACTS, WE_KEEP, WE_NEVER_ASK } from "@/lib/weKeep";
import { useJoin } from "./JoinProvider";
import { BACK, Step, useMove } from "./Step";

const link = "font-semibold text-content-brand underline underline-offset-4";
const BUDDY_CHOICES = [
  { value: "yes", label: "Yes, With the Buddy" },
  { value: "no", label: "No, Without the Buddy" },
] as const;
/** The list is written to be read as sentences. Here each reason stands beside
 *  its thing, so it begins with a capital and the comma between them goes. */
const KEPT = WE_KEEP.map(({ what, why }) => ({ what: what.replace(/,$/, ""), why: why[0]!.toUpperCase() + why.slice(1) }));

/** The parent's consent. Each thing is said in plain words first and asked on
 *  its own, and nothing is ever chosen for them. */
export function YourSay() {
  const { j, change } = useJoin();
  const move = useMove();
  const { form, problems, clear, check } = useProblems<keyof Consent>();
  return (
    <Step step="your-say" title="Your Say" lead="Two things to read and answer. Nothing is chosen for you.">
      <form
        ref={form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const { account, buddy } = j.consent;
          if (!check({ account: account ? null : "Tick this if you agree. Without it we can’t open an account.", buddy: buddy ? null : "Please answer yes or no. Either is fine." })) return;
          change(agree);
          move(stepHref("your-child"));
        }}
      >
        <section aria-labelledby="account" className="k-say">
          <DraftNote className="mb-4 text-[0.9375rem]">{LAWYER}</DraftNote>
          <h2 id="account" className="k-say-title">Your Child’s Account</h2>
          <p className="mt-2 leading-relaxed">To run it, we keep:</p>
          <ul className="k-kept">
            {KEPT.map(({ what, why }) => (
              <li key={what}>
                <strong className="font-bold">{what}</strong>
                <span className="text-content-muted">{why}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 leading-relaxed">{WE_NEVER_ASK} You can withdraw your consent or delete everything, in the account, whenever you like.</p>
          <p className="mt-4 rounded-[18px] border border-dashed border-line-field px-5 py-4 leading-relaxed">
            <strong className="font-semibold">Not Decided Yet.</strong> How we check that the person agreeing is an adult. Our lawyer will settle it before any child joins.
          </p>
          <label className={cn("k-agree", problems.account && "k-agree-wrong")}>
            <input
              type="checkbox"
              checked={j.consent.account}
              onChange={(e) => {
                clear("account");
                change((s) => setConsent(s, { account: e.target.checked }));
              }}
              aria-invalid={problems.account ? true : undefined}
              aria-describedby={problems.account ? "account-problem" : undefined}
              className="scroll-mt-28"
            />
            <span>I am an adult and this child’s parent or guardian. I agree to Krama Home keeping these things to run my child’s account.</span>
          </label>
          <Problem id="account-problem">{problems.account}</Problem>
        </section>

        <section aria-labelledby="buddy" className="k-say">
          <h2 id="buddy" className="k-say-title">Krama Buddy</h2>
          <ul className="k-told">
            {BUDDY_FACTS.map((fact) => <li key={fact}>{fact}</li>)}
          </ul>
          <div
            role="radiogroup"
            aria-labelledby="buddy-question"
            aria-invalid={problems.buddy ? true : undefined}
            aria-describedby={problems.buddy ? "buddy-problem" : "buddy-either"}
            className="mt-7"
          >
            <p id="buddy-question" className="text-lg font-bold leading-snug">May Your Child Use the Buddy?</p>
            <p id="buddy-either" className="mt-1 leading-relaxed text-content-muted">Lessons, practice, hints and checks work either way. You can change this later in the account.</p>
            <div className="k-two mt-3.5">
              {BUDDY_CHOICES.map(({ value, label }) => (
                <label key={value} className={problems.buddy ? "k-two-wrong" : undefined}>
                  <input
                    type="radio"
                    name="buddy"
                    checked={j.consent.buddy === value}
                    onChange={() => {
                      clear("buddy");
                      change((s) => setConsent(s, { buddy: value }));
                    }}
                    className="scroll-mt-28"
                  />
                  {label}
                  <span aria-hidden className="k-two-tick"><Check className="h-3.5 w-3.5" strokeWidth={3.5} /></span>
                </label>
              ))}
            </div>
          </div>
          <Problem id="buddy-problem">{problems.buddy}</Problem>
        </section>

        <p className="mt-7 leading-relaxed text-content-muted">
          More in <Link href="/safety" className={link}>Safety and Your Child’s Data</Link>, the <Link href="/privacy" className={link}>Privacy Notice</Link> and the <Link href="/terms" className={link}>Terms</Link>. This page waits for you while you read them. If you don’t agree, close it: nothing is kept.
        </p>
        <div className="k-go pt-5">
          <Button type="submit" size="xl">Save My Answers</Button>
          <ButtonLink href={stepHref("confirm")} variant="tinted" size="xl" className={BACK}>Back</ButtonLink>
        </div>
      </form>
    </Step>
  );
}
