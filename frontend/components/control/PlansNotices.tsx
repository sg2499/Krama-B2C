"use client";

import { useState } from "react";
import { forEveryone } from "@/lib/control/record";
import { LATER_ON_WHATSAPP, NOTICES } from "@/lib/control/settings";
import { cn } from "@/lib/utils";
import { useControl } from "./ControlStore";
import { DoneNote, Head, panel, Section, Tag, type Done } from "./Parts";
import { NotFollowedYet, SettingCard, Settled } from "./Settings";

/** Nothing can be sold yet, so there is nothing to press. */
export function Plans() {
  const { view } = useControl();
  return (
    <>
      <Head title="Plans">What a family will pay for. Nothing can be sold until the price, the free period and the refund rule are decided.</Head>
      <Section title="Not Decided Yet" className="mt-0">
        <Settled rows={[
          { name: "The Price", line: "Decided when payments are built.", tag: "Not Decided" },
          { name: "The Free Period", line: "Whether there is one, and how long.", tag: "Not Decided" },
          { name: "The Refund Rule", line: "One sentence, shown before a parent pays.", tag: "Not Decided" },
        ]} />
      </Section>
      <Section title="Already Settled">
        <Settled rows={[
          { name: "One Live Plan for a Child", line: "A second one can’t be bought while the first is running, so nobody is charged twice." },
          { name: "No Automatic Charge", line: "When a plan ends, it ends. The parent chooses whether to take another." },
          { name: "Leaving Is a Button", line: "Cancel and Ask for a Refund are in the child’s account, behind a Parent Code. Nobody has to ring us." },
        ]} />
      </Section>
      <Section title="Plans Now">
        <p className={cn(panel, "px-5 py-4 leading-relaxed")}><strong className="font-semibold tabular-nums">0 of {view.families.length} families</strong> have a plan. Plans aren’t open.</p>
      </Section>
    </>
  );
}

export function Notices() {
  const { control } = useControl();
  const [done, setDone] = useState<Done>(null);
  return (
    <>
      <Head title="Notices">Everything Krama can tell a parent, and the words. By email first. WhatsApp comes later.</Head>
      <DoneNote done={done} onUndone={setDone} />
      <p className={cn(panel, "mb-6 px-5 py-4 leading-relaxed")}><strong className="font-semibold">Never in a notice:</strong> what a child writes to the Buddy. None is a sales message, and none goes to a child.</p>
      <NotFollowedYet />
      <ul className="grid gap-4">
        {NOTICES.map((n) => (
          <li key={n.id} className={cn(panel, "overflow-hidden")}>
            <div className="p-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <h2 className="font-semibold">{n.name}</h2>
                <Tag>{n.setting ? forEveryone(control, n.setting) : "Always Sent"}</Tag>
                <Tag tone="waiting">Draft</Tag>
              </div>
              <p className="mt-1 leading-relaxed text-content-muted">{n.when}</p>
              <blockquote className="mt-3 border-l-4 border-ink-200 pl-4 leading-relaxed">
                <p className="font-semibold">{n.subject}</p>
                <p className="mt-1">{n.body}</p>
              </blockquote>
            </div>
            {n.setting ? <div className="px-5 pb-5"><SettingCard setting={n.setting} title={false} onDone={setDone} /></div> : null}
          </li>
        ))}
      </ul>
      <Section title="Later, on WhatsApp">
        <Settled rows={LATER_ON_WHATSAPP.map((row) => ({ ...row, tag: "Waiting for Our Lawyer" }))} />
      </Section>
      <Section title="Not Decided Yet">
        <Settled rows={[
          { name: "A Child May Be in Danger", line: "Whether a parent is told, when, and by whom. It may be the parent who is hurting the child.", tag: "Waiting for Our Lawyer" },
          { name: "The Buddy Is Off for Everyone", line: "Whether parents get a notice, or only see it in the account.", tag: "Not Decided" },
        ]} />
      </Section>
    </>
  );
}
