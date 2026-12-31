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
import { DoneNote, NO_NAMES, Part, ReasonDialog, Tag, Wide, type Done } from "./Parts";
import { NotFollowedYet, SettingCard, Settled } from "./Settings";

const POINTS = "grid list-disc gap-2 pl-5 marker:text-saffron-600";

/** The Buddy for every child at once. Off works the moment it is written. */
export function BuddySettings() {
  const { control, view } = useControl();
  const [done, setDone] = useState<Done>(null);
  const lines = useMemo(() => countLines(everyWord()), []);
  return (
    <Wide title="Buddy" lead="What Krama sets for every child who has the Buddy." notes={done ? <DoneNote done={done} onUndone={setDone} /> : null}>
      <Switch key={buddySwitch(control).choice} onDone={setDone} />
      <Part title="Limits">
        <NotFollowedYet />
        <div className="kc-settings mt-1"><SettingCard setting={BUDDY_LIMIT} onDone={setDone} /></div>
        <Settled rows={[
          { name: "Spending in a Month", line: "What Krama may spend on the AI before it stops by itself. It needs real use to set, so it comes with the AI.", tag: "Not Decided" },
          { name: "Used Today", line: `${view.wroteToday} ${view.wroteToday === 1 ? "message" : "messages"}, from the sample child’s screens in this browser. No AI runs in this outline, so nothing was spent.` },
        ]} />
      </Part>
      <Part title="Its Words">
        <Link href="/control/settings/buddy/words" className="mt-3 flex items-center gap-4 border-t border-line py-3.5 leading-normal hover:bg-surface-brand">
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 font-bold">What the Buddy Can Say <Tag tone="waiting">All Drafts</Tag></span>
            <span className="kc-soft mt-0.5 block">All {lines} lines, to read and search. The academic reviewer has not approved one yet.</span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-content-brand" aria-hidden />
        </Link>
      </Part>
    </Wide>
  );
}

function Switch({ onDone }: { onDone: (d: Done) => void }) {
  const { control, view, act } = useControl();
  const [asking, setAsking] = useState(false);
  const { choice, entry } = buddySwitch(control);
  const on = choice === "on";
  const yes = view.families.filter((f) => f.buddy === "on").length;
  return (
    <>
      <section aria-labelledby="switch" className={cn("kc-switch", on ? "kc-switch-on" : "on-ink kc-switch-off")}>
        <h2 id="switch" className="kc-switch-name">The Buddy for Everyone</h2>
        {/* The word stands large; a person who hears the page is told all of it. */}
        <p className="kc-switch-word"><span aria-hidden>{on ? "On" : "Off"}</span><span className="sr-only">{on ? "On" : "Off for Everyone"}</span></p>
        <div className="kc-switch-words">
          <p className="font-medium">
            {on ? `${yes} of ${view.families.length} parents said yes. Turning it off is for emergencies, and works at once.` : `Since ${formatDay(entry!.on)}. No child can write to it, whatever their parent answered.`}
          </p>
          {on ? null : <p className="[overflow-wrap:anywhere]">Written: {entry!.reason}</p>}
        </div>
        <Button variant="secondary" size="desk" className={cn("kc-switch-act", on && "border-coral-600 text-coral-800 hover:border-coral-700 hover:bg-coral-50 hover:text-coral-800")} onClick={() => setAsking(true)}>{on ? "Turn It Off for Everyone" : "Turn It On Again"}</Button>
      </section>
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
    </>
  );
}
