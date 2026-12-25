"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { handOver } from "@/lib/handOver";
import { CHILD } from "@/lib/sample/family";
import { SAMPLE_SIGN_IN } from "@/lib/sample/joining";
import { useJoin } from "./JoinProvider";
import { OutlineNote, Step } from "./Step";

export function Ready() {
  const { j } = useJoin();
  const router = useRouter();
  const buddy = j.consent.buddy;
  // The answer goes on to the child's screens however this page is left. Only
  // Anaya's are built, so what is said for another child stops here.
  useEffect(() => {
    if (j.another || !buddy) return;
    handOver(buddy === "no" ? "off" : "on");
  }, [j.another, buddy]);
  const child = j.child.firstName.trim();
  const rows = [
    { name: "Sign-In Name", value: j.signInName },
    { name: "Password", value: "The one you just chose. Write it down for your child. Nobody can read it to you later." },
    { name: "Krama Buddy", value: buddy === "no" ? "No. You asked for the account without it. You can change that later in the account." : "Yes. You can read every message, and turn it off later in the account." },
    { name: "If the Password Is Forgotten", value: `A code to ${j.confirmed ?? "your email"} lets you choose a new one.` },
  ];
  return (
    <Step step="ready" title={`${child}’s Account Is Ready`} lead={j.another ? "It is a separate account, with its own plan and its own proof." : buddy === "no" ? `Next, ${child} says which chapter the class is on, and gets the first plan.` : `Next, the Buddy says hello to ${child}, asks which chapter the class is on, and makes the first plan.`}>
      <dl className="mt-8 border-t border-line-strong">
        {rows.map(({ name, value }) => (
          <div key={name} className="border-b border-line-strong py-4">
            <dt className="text-sm font-semibold text-content-muted">{name}</dt>
            <dd className="mt-1 break-words leading-relaxed">{value}</dd>
          </div>
        ))}
      </dl>
      <OutlineNote className="mt-6">
        nothing you typed was kept, so the sign-in you chose doesn’t open anything. The Sign In page takes one sample: <strong className="font-semibold">{SAMPLE_SIGN_IN.name}</strong> with <strong className="font-semibold">{SAMPLE_SIGN_IN.password}</strong>.
        {child === CHILD.firstName ? null : ` Only ${CHILD.firstName}’s screens are built, so they open next.`}
        {j.another ? null : ` When you go on with the button below, your ${buddy === "no" ? "No" : "Yes"} to the Buddy is kept in this browser, and ${CHILD.firstName}’s screens follow it.${buddy === "no" ? " If you close or reload this page first, it is forgotten with the rest, and the sample family’s Yes is used." : ""}`}
      </OutlineNote>
      <Button onClick={() => router.push(j.another ? "/today" : "/welcome")} variant="accent" size="lg" className="mt-8 w-full sm:w-auto">
        {j.another ? `Open ${CHILD.firstName}’s Krama` : child === CHILD.firstName ? `Hand the Phone to ${child}` : `Go On as ${CHILD.firstName}`}
      </Button>
    </Step>
  );
}
