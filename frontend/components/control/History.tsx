"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { formatDay } from "@/lib/dates";
import { canUndo, undo, wasUndone, type Control, type Entry, type What } from "@/lib/control/record";
import { everySetting } from "@/lib/control/settings";
import type { View } from "@/lib/control/view";
import { cn } from "@/lib/utils";
import { useControl } from "./ControlStore";
import { DoneNote, Empty, Head, panel, Tag, type Done } from "./Parts";

const TITLES: Record<Exclude<What, "undo">, string> = {
  "read-worry": "Read a Worrying Message",
  "note-worry": "Added a Note to a Worrying Message",
  "judge-reply": "Judged a Flagged Reply",
  "settle-question": "Settled a Disputed Question",
  "open-words": "Opened What Was Hidden",
  "send-code": "Sent a New-Password Code",
  "correct-email": "Asked to Correct a Parent’s Email",
  "correct-mobile": "Asked to Correct a Parent’s Mobile",
  "switch-buddy": "Switched the Buddy for Everyone",
  "try-change": "Tried on the Test Families",
  "use-change": "Used for Everyone",
};
/** A setting is named, since many can be tried and used. */
const settingOf = (about: string) => everySetting().find(({ setting }) => setting.id === about);
function titleOf(c: Control, e: Entry): string {
  if (e.what !== "undo") {
    const named = e.what === "try-change" || e.what === "use-change" ? settingOf(e.about)?.setting.name : undefined;
    return named ? `${TITLES[e.what]}: ${named}` : TITLES[e.what];
  }
  const first = c.entries.find((x) => x.id === e.undoes);
  return first && first.what !== "undo" ? `Undid: ${titleOf(c, first)}` : "Undid a Change";
}

/** Where the thing is now, if it is still there. A review never says whose. */
function placeOf(v: View, e: Entry): { href: string; label: string } | null {
  if (e.what === "switch-buddy") return { href: "/control/settings/buddy", label: "Open the Switch" };
  const setting = settingOf(e.about);
  if (setting) return { href: setting.href, label: "Open the Setting" };
  const family = v.families.find((f) => f.id === e.about);
  if (family) return { href: `/control/families/${family.id}`, label: `${family.child}’s Family` };
  if (v.worries.some((w) => w.key === e.about) && e.what !== "judge-reply") return { href: `/control/review/worrying#${e.about}`, label: "Open the Message" };
  if (v.replies.some((r) => r.key === e.about)) return { href: `/control/review/replies#${e.about}`, label: "Open the Reply" };
  if (v.disputes.some((d) => d.key === e.about)) return { href: `/control/review/questions#${e.about}`, label: "Open the Question" };
  return null;
}

export function HistoryList({ entries, empty, onDone, places = false }: { entries: Entry[]; empty: string; onDone: (d: Done) => void; places?: boolean }) {
  const { control, view, act } = useControl();
  if (!entries.length) return <Empty>{empty}</Empty>;
  return (
    <ol reversed className={cn(panel, "overflow-hidden")}>
      {[...entries].reverse().map((e) => {
        const place = places ? placeOf(view, e) : null;
        const title = titleOf(control, e);
        return (
          <li key={e.id} className="grid gap-x-5 gap-y-2 border-b border-ink-200 px-5 py-4 leading-relaxed last:border-b-0 sm:grid-cols-[7.5rem_1fr_auto]">
            <p className="text-sm text-content-muted sm:pt-0.5">{formatDay(e.on)}<span className="ml-3 sm:ml-0 sm:block">{e.who}</span></p>
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold">{title}{wasUndone(control, e) ? <Tag>Undone</Tag> : null}</p>
              {e.after ? (
                <p className="mt-1 flex flex-wrap items-center gap-x-2 [overflow-wrap:anywhere]">
                  {e.before ? <><span className="sr-only">From </span><span className="text-content-muted">{e.before}</span><ArrowRight className="h-4 w-4 shrink-0 text-content-subtle" aria-hidden /><span className="sr-only"> to </span></> : null}
                  <span>{e.after}</span>
                </p>
              ) : null}
              {e.reason ? <p className="mt-1 [overflow-wrap:anywhere]"><span className="text-content-muted">Written: </span>{e.reason}</p> : null}
              {place ? <Link href={place.href} className="inline-flex min-h-11 items-center font-semibold text-content-brand underline underline-offset-4">{place.label}</Link> : null}
            </div>
            {canUndo(control, e) ? (
              <div>
                <Button variant="secondary" leadingIcon={<Undo2 className="h-4 w-4" />} aria-label={`Undo: ${title}, ${formatDay(e.on)}`} onClick={() => onDone(act((c, today) => undo(c, e.id, today)) ? { text: "Undone. It is as it was before." } : { text: "That was already undone, in another tab." })}>Undo</Button>
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

export function ChangeHistory() {
  const { control } = useControl();
  const [done, setDone] = useState<Done>(null);
  return (
    <>
      <Head title="Change History">Everything done in Krama Control, newest first. Nothing can be taken out of it. An undone change stays, with a new line that says so.</Head>
      <DoneNote done={done} onUndone={setDone} />
      <HistoryList entries={control.entries} empty="Nothing has been done yet. Every decision, correction and code sent will be listed here." onDone={setDone} places />
    </>
  );
}
