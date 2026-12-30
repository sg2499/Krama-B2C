"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { handOver } from "@/lib/handOver";
import { CHILD } from "@/lib/sample/family";
import { SAMPLE_SIGN_IN } from "@/lib/sample/joining";
import { cn } from "@/lib/utils";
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
    { name: "Password", value: "The one you just chose. Write it down for your child. Nobody can read it to you later." },
    { name: "Krama Buddy", value: buddy === "no" ? "No. You asked for the account without it. You can change that later in the account." : "Yes. You can read every message, and turn it off later in the account." },
    { name: "If the Password Is Forgotten", value: `A code to ${j.confirmed ?? "your email"} lets you choose a new one.` },
  ];
  return (
    <Step step="ready" title={`${child}’s Account Is Ready`} lead={j.another ? "It is a separate account, with its own plan and its own proof." : buddy === "no" ? `Next, ${child} says which chapter the class is on, and gets the first plan.` : `Next, the Buddy says hello to ${child}, asks which chapter the class is on, and makes the first plan.`}>
      <dl className="k-slip">
        <div>
          <dt>Sign-In Name</dt>
          <dd className={cn("k-slip-name", (j.signInName ?? "").length > 13 && "k-slip-name-long")}>{j.signInName}</dd>
        </div>
        {rows.map(({ name, value }) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="k-go">
        <Button onClick={() => router.push(j.another ? "/today" : "/welcome")} variant="gold" size="xl">
          {j.another ? `Open ${CHILD.firstName}’s Krama` : child === CHILD.firstName ? `Hand the Phone to ${child}` : `Go On as ${CHILD.firstName}`}
        </Button>
      </div>
      <OutlineNote className="mt-6">
        nothing you typed was kept, so the sign-in you chose doesn’t open anything. The Sign In page takes one sample: <strong className="font-semibold">{SAMPLE_SIGN_IN.name}</strong> with <strong className="font-semibold">{SAMPLE_SIGN_IN.password}</strong>.
        {child === CHILD.firstName ? null : ` Only ${CHILD.firstName}’s screens are built, so they open next.`}
        {j.another ? null : ` When you go on with the button above, your ${buddy === "no" ? "No" : "Yes"} to the Buddy is kept in this browser, and ${CHILD.firstName}’s screens follow it.${buddy === "no" ? " If you close or reload this page first, it is forgotten with the rest, and the sample family’s Yes is used." : ""}`}
      </OutlineNote>
    </Step>
  );
}
