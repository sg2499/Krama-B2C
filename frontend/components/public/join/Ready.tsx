"use client";

import { ButtonLink } from "@/components/ui/Button";
import { CHILD } from "@/lib/sample/family";
import { SAMPLE_SIGN_IN } from "@/lib/sample/joining";
import { useJoin } from "./JoinProvider";
import { OutlineNote, Step } from "./Step";

export function Ready() {
  const { j } = useJoin();
  const child = j.child.firstName.trim();
  const rows = [
    { name: "Sign-In Name", value: j.signInName },
    { name: "Password", value: "The one you just chose. Write it down for your child. Nobody can read it to you later." },
    { name: "Krama Buddy", value: j.consent.buddy === "no" ? "No. You asked for the account without it." : "Yes. You can read every message." },
    { name: "If the Password Is Forgotten", value: `A code to ${j.confirmed ?? "your email"} lets you choose a new one.` },
  ];
  return (
    <Step step="ready" title={`${child}’s Account Is Ready`} lead={j.another ? "It is a separate account, with its own plan and its own proof." : `Next, the Buddy says hello to ${child}, asks which chapter the class is on, and makes the first plan.`}>
      <dl className="mt-8 border-t border-line-strong">
        {rows.map(({ name, value }) => (
          <div key={name} className="border-b border-line-strong py-4">
            <dt className="text-sm font-semibold text-content-muted">{name}</dt>
            <dd className="mt-1 break-words leading-relaxed">{value}</dd>
          </div>
        ))}
      </dl>
      <OutlineNote className="mt-6">
        nothing was kept, so the sign-in you chose doesn’t open anything. The Sign In page takes one sample: <strong className="font-semibold">{SAMPLE_SIGN_IN.name}</strong> with <strong className="font-semibold">{SAMPLE_SIGN_IN.password}</strong>.
        {child === CHILD.firstName ? null : ` Only ${CHILD.firstName}’s screens are built, so they open next.`}
        {j.consent.buddy === "no" ? ` ${CHILD.firstName}’s screens still show the Buddy.` : null}
      </OutlineNote>
      <ButtonLink href={j.another ? "/today" : "/welcome"} variant="accent" size="lg" className="mt-8 w-full sm:w-auto">
        {j.another ? `Open ${CHILD.firstName}’s Krama` : child === CHILD.firstName ? `Hand the Phone to ${child}` : `Go On as ${CHILD.firstName}`}
      </ButtonLink>
    </Step>
  );
}
