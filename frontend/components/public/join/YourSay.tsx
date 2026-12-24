"use client";

import Link from "next/link";
import { DraftNote, LAWYER, Points, Undecided } from "@/components/public/Prose";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Problem, useProblems } from "@/components/ui/Field";
import { agree, setConsent, stepHref, type Consent } from "@/lib/join";
import { cn } from "@/lib/utils";
import { WE_KEEP, WE_NEVER_ASK } from "@/lib/weKeep";
import { useJoin } from "./JoinProvider";
import { OutlineNote, Step, useMove } from "./Step";

const link = "font-semibold text-content-brand underline underline-offset-4";
const BUDDY_CHOICES = [
  { value: "yes", label: "Yes, With the Buddy" },
  { value: "no", label: "No, Without the Buddy" },
] as const;

/** The parent's consent. Each thing is said in plain words first and asked on
 *  its own, and nothing is ever chosen for them. */
export function YourSay() {
  const { j, change } = useJoin();
  const move = useMove();
  const { form, problems, clear, check } = useProblems<keyof Consent>();
  return (
    <Step step="your-say" title="Your Say" lead="Two things to read and answer. Nothing is chosen for you.">
      <DraftNote className="mt-6">{LAWYER}</DraftNote>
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
        <section aria-labelledby="account" className="mt-8 border-t border-line-strong pt-6">
          <h2 id="account" className="font-display text-display-sm font-semibold">Your Child’s Account</h2>
          <p className="mt-2 leading-relaxed">To run it, we keep:</p>
          <div className="mt-3 leading-relaxed">
            <Points>
              {WE_KEEP.map(({ what, why }) => (
                <li key={what}><strong className="font-semibold">{what}</strong> {why}</li>
              ))}
            </Points>
          </div>
          <p className="mt-4 leading-relaxed">{WE_NEVER_ASK} You can withdraw your consent or delete everything, in the account, whenever you like.</p>
          <div className="mt-5">
            <Undecided><p>How we check that the person agreeing is an adult. Our lawyer will settle it before any child joins.</p></Undecided>
          </div>
          <label className={cn("mt-5 flex cursor-pointer items-start gap-3.5 rounded-2xl border bg-surface p-4 leading-relaxed hover:border-brand-400", problems.account ? "border-coral-600" : "border-line-field")}>
            <input
              type="checkbox"
              checked={j.consent.account}
              onChange={(e) => {
                clear("account");
                change((s) => setConsent(s, { account: e.target.checked }));
              }}
              aria-invalid={problems.account ? true : undefined}
              aria-describedby={problems.account ? "account-problem" : undefined}
              className="mt-0.5 h-6 w-6 shrink-0 scroll-mt-6 accent-brand-700"
            />
            <span>I am an adult and this child’s parent or guardian. I agree to Krama Home keeping these things to run my child’s account.</span>
          </label>
          <Problem id="account-problem">{problems.account}</Problem>
        </section>

        <section aria-labelledby="buddy" className="mt-10 border-t border-line-strong pt-6">
          <h2 id="buddy" className="font-display text-display-sm font-semibold">Krama Buddy</h2>
          <div className="mt-3 leading-relaxed">
            <Points>
              <li>It is an AI your child can write to. It can make mistakes, and it never marks an answer.</li>
              <li>What your child writes is kept. You can read all of it, and your child is told so.</li>
              <li>Someone at Krama reads a message when it has been flagged.</li>
              <li>If a child writes that they are being hurt, it shows buttons to call 1098 and 112.</li>
            </Points>
          </div>
          <div
            role="radiogroup"
            aria-labelledby="buddy-question"
            aria-invalid={problems.buddy ? true : undefined}
            aria-describedby={problems.buddy ? "buddy-problem" : "buddy-either"}
            className="mt-5"
          >
            <p id="buddy-question" className="font-semibold">May Your Child Use the Buddy?</p>
            <p id="buddy-either" className="mt-1 text-sm leading-relaxed text-content-muted">Lessons, practice, hints and checks work either way.</p>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {BUDDY_CHOICES.map(({ value, label }) => (
                <label key={value} className={cn("flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border bg-surface px-4 font-semibold hover:border-brand-400", problems.buddy ? "border-coral-600" : j.consent.buddy === value ? "border-brand-700" : "border-line-field")}>
                  <input
                    type="radio"
                    name="buddy"
                    checked={j.consent.buddy === value}
                    onChange={() => {
                      clear("buddy");
                      change((s) => setConsent(s, { buddy: value }));
                    }}
                    className="h-5 w-5 shrink-0 scroll-mt-28 accent-brand-700"
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
          <Problem id="buddy-problem">{problems.buddy}</Problem>
          {j.consent.buddy === "no" ? <OutlineNote className="mt-4">your child’s screens still show the Buddy. The ones without it are not built yet.</OutlineNote> : null}
        </section>

        <p className="mt-8 leading-relaxed text-content-muted">
          More in <Link href="/safety" className={link}>Safety and Your Child’s Data</Link>, the <Link href="/privacy" className={link}>Privacy Notice</Link> and the <Link href="/terms" className={link}>Terms</Link>. This page waits for you while you read them. If you don’t agree, close it: nothing is kept.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg" variant="accent" className="w-full sm:w-auto">Save My Answers</Button>
          <ButtonLink href={stepHref("confirm")} variant="ghost" size="lg" className="w-full sm:w-auto">Back</ButtonLink>
        </div>
      </form>
    </Step>
  );
}
