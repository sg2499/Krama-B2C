"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { buddySwitch, switchBuddy } from "@/lib/control/record";
import { BUDDY_LIMIT } from "@/lib/control/settings";
import { countLines, everyWord } from "@/lib/control/words";
import { formatDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { useControl } from "./ControlStore";
import { DoneNote, Head, NO_NAMES, panel, ReasonDialog, Section, Tag, type Done } from "./Parts";
import { NotFollowedYet, SettingCard, Settled } from "./Settings";

const POINTS = "grid list-disc gap-2 pl-5 marker:text-saffron-600";

/** The Buddy for every child at once. Off works the moment it is written. */
export function BuddySettings() {
  const { control, view } = useControl();
  const [done, setDone] = useState<Done>(null);
  const lines = useMemo(() => countLines(everyWord()), []);
  return (
    <>
      <Head title="Buddy">What Krama sets for every child who has the Buddy.</Head>
      <DoneNote done={done} onUndone={setDone} />
      <Switch key={buddySwitch(control).choice} onDone={setDone} />
      <Section title="Limits">
        <NotFollowedYet />
        <div className="grid gap-4">
          <SettingCard setting={BUDDY_LIMIT} onDone={setDone} />
          <Settled rows={[
            { name: "Spending in a Month", line: "What Krama may spend on the AI before it stops by itself. It needs real use to set, so it comes with the AI.", tag: "Not Decided" },
            { name: "Used Today", line: `${view.wroteToday} ${view.wroteToday === 1 ? "message" : "messages"}, from the sample child’s screens in this browser. No AI runs in this outline, so nothing was spent.` },
          ]} />
        </div>
      </Section>
      <Section title="Its Words">
        <Link href="/control/settings/buddy/words" className={cn(panel, "flex items-center gap-4 px-5 py-4 leading-relaxed hover:bg-surface-brand")}>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold">What the Buddy Can Say <Tag tone="waiting">All Drafts</Tag></span>
            <span className="mt-0.5 block text-content-muted">All {lines} lines, to read and search. The academic reviewer has not approved one yet.</span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-content-faint" aria-hidden />
        </Link>
      </Section>
    </>
  );
}

function Switch({ onDone }: { onDone: (d: Done) => void }) {
  const { control, view, act } = useControl();
  const [asking, setAsking] = useState(false);
  const { choice, entry } = buddySwitch(control);
  const on = choice === "on";
  const yes = view.families.filter((f) => f.buddy === "on").length;
  return (
    <Section title="The Buddy for Everyone" className="mt-0">
      <div className={cn(panel, "p-5", !on && "border-2 border-ink-900")}>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <div className="min-w-0 flex-1 basis-64">
            <p className="font-display text-2xl font-semibold">{on ? "On" : "Off for Everyone"}</p>
            <p className="mt-1 leading-relaxed text-content-muted">
              {on ? `${yes} of ${view.families.length} parents said yes. Turning it off is for emergencies, and works at once.` : `Since ${formatDay(entry!.on)}. No child can write to it, whatever their parent answered.`}
            </p>
            {on ? null : <p className="mt-2 leading-relaxed [overflow-wrap:anywhere]"><span className="text-content-muted">Written: </span>{entry!.reason}</p>}
          </div>
          <Button variant={on ? "danger" : "primary"} onClick={() => setAsking(true)}>{on ? "Turn It Off for Everyone" : "Turn It On Again"}</Button>
        </div>
      </div>
      {asking ? (
        <ReasonDialog
          title={on ? "Turn the Buddy Off" : "Turn the Buddy On"}
          label={on ? "What Has Gone Wrong?" : "What Was Put Right?"}
          hint={NO_NAMES}
          action={on ? "Turn It Off Now" : "Turn It On"}
          onClose={() => setAsking(false)}
          onDone={(reason) => {
            const entry = act((c, today) => switchBuddy(c, on ? "off" : "on", reason, today));
            onDone(entry ? { text: on ? "The Buddy is off for everyone." : "The Buddy is on again." } : { text: "That was already done, in another tab." });
            setAsking(false);
          }}
        >
          <ul className={POINTS}>
            {(on
              ? ["It stops at once, on every child’s screens.", "Talk to Someone, lessons, practice, hints and checks stay.", "Old messages stay, to read. No parent’s answer is changed."]
              : ["Every family is back to its own answer.", "A child who has met it finds it where it was. Any other child hears its hello first."]
            ).map((x) => <li key={x}>{x}</li>)}
          </ul>
        </ReasonDialog>
      ) : null}
    </Section>
  );
}
