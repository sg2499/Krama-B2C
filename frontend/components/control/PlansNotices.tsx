"use client";

import { useLayoutEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { forEveryone } from "@/lib/control/record";
import { LATER_ON_WHATSAPP, NOTICES } from "@/lib/control/settings";
import { useControl } from "./ControlStore";
import { Beside, DoneNote, Part, Tag, Wide, type Done } from "./Parts";
import { NotFollowedYet, SettingCard, Settled } from "./Settings";

/** Nothing can be sold yet, so there is nothing to press. */
export function Plans() {
  const { view } = useControl();
  return (
    <Wide title="Plans" lead="What a family will pay for. Nothing can be sold until the price, the free period and the refund rule are decided.">
      <Part title="Not Decided Yet">
        <Settled rows={[
          { name: "The Price", line: "Decided when payments are built.", tag: "Not Decided" },
          { name: "The Free Period", line: "Whether there is one, and how long.", tag: "Not Decided" },
          { name: "The Refund Rule", line: "One sentence, shown before a parent pays.", tag: "Not Decided" },
        ]} />
      </Part>
      <Part title="Already Settled">
        <Settled rows={[
          { name: "One Live Plan for a Child", line: "A second one can’t be bought while the first is running, so nobody is charged twice." },
          { name: "No Automatic Charge", line: "When a plan ends, it ends. The parent chooses whether to take another." },
          { name: "Leaving Is a Button", line: "Cancel and Ask for a Refund are in the child’s account, behind a Parent Code. Nobody has to ring us." },
        ]} />
      </Part>
      <Part title="Plans Now">
        <p className="mt-2 leading-normal"><strong className="font-bold tabular-nums">0 of {view.families.length} families</strong> have a plan. Plans aren’t open.</p>
      </Part>
    </Wide>
  );
}

/** Every notice in the night, and the open one on the white block. */
export function Notices() {
  const { control } = useControl();
  const [done, setDone] = useState<Done>(null);
  const [open, setOpen] = useState(0);
  // Today and Change History link to one that can be changed.
  useLayoutEffect(() => {
    const to = NOTICES.findIndex((x) => x.setting && `#${x.setting.id}` === window.location.hash);
    if (to >= 0) setOpen(to);
  }, []);
  const n = NOTICES[open]!;
  const go = (to: number) => {
    setDone(null);
    setOpen(to);
  };
  const state = (x: (typeof NOTICES)[number]) => (x.setting ? forEveryone(control, x.setting) : "Always Sent");
  return (
    <Beside
      title="Notices"
      lead="Everything Krama can tell a parent, and the words. By email first. WhatsApp comes later."
      notes={done ? <DoneNote done={done} onUndone={setDone} /> : null}
      side={
        <ul aria-label="Notices" className="kc-queue kc-waiting-list mt-6">
          {NOTICES.map((x, i) => (
            <li key={x.id}>
              <button type="button" aria-current={i === open ? "true" : undefined} onClick={() => go(i)}>
                <strong>{x.name}</strong>
                <span className="kc-queue-line">{x.when}</span>
              </button>
            </li>
          ))}
        </ul>
      }
    >
      <div className="kc-pager">
        <button type="button" aria-label="The Notice Before" aria-disabled={open < 1} onClick={() => open > 0 && go(open - 1)}><ChevronLeft className="h-5 w-5" aria-hidden /></button>
        <p role="status" className="font-bold">{open + 1} of {NOTICES.length}</p>
        <button type="button" aria-label="The Next Notice" aria-disabled={open >= NOTICES.length - 1} onClick={() => open < NOTICES.length - 1 && go(open + 1)}><ChevronRight className="h-5 w-5" aria-hidden /></button>
      </div>
      <section aria-labelledby="notice" aria-live="polite" className="pt-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h2 id="notice" className="kc-h2">{n.name}</h2>
          <Tag>{state(n)}</Tag>
          <Tag tone="waiting">Draft</Tag>
        </div>
        <p className="kc-soft mt-1 leading-normal">{n.when}</p>
        <div className="kc-letter">
          <p>Email to the parent</p>
          <blockquote>
            <p className="kc-letter-title">{n.subject}</p>
            <p>{n.body}</p>
          </blockquote>
        </div>
      </section>
      {n.setting ? <><NotFollowedYet /><div className="kc-settings"><SettingCard setting={n.setting} title={false} onDone={setDone} /></div></> : null}
      <p className="mt-6 border-t border-line pt-5 leading-normal"><strong className="font-bold">Never in a notice:</strong> what a child writes to the Buddy. None is a sales message, and none goes to a child.</p>
      <Part title="Later, on WhatsApp">
        <Settled rows={LATER_ON_WHATSAPP.map((row) => ({ ...row, tag: "Waiting for Our Lawyer" }))} />
      </Part>
      <Part title="Not Decided Yet">
        <Settled rows={[
          { name: "A Child May Be in Danger", line: "Whether a parent is told, when, and by whom. It may be the parent who is hurting the child.", tag: "Waiting for Our Lawyer" },
          { name: "The Buddy Is Off for Everyone", line: "Whether parents get a notice, or only see it in the account.", tag: "Not Decided" },
        ]} />
      </Part>
    </Beside>
  );
}
