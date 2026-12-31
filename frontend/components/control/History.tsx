"use client";

import { useState } from "react";
import Link from "next/link";
import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { formatDay } from "@/lib/dates";
import { canUndo, undo, wasUndone, type Control, type Entry, type What } from "@/lib/control/record";
import { everySetting } from "@/lib/control/settings";
import type { View } from "@/lib/control/view";
import { useControl } from "./ControlStore";
import { Cell, DoneNote, Empty, FromTo, Named, Row, Table, Tag, Wide, type Done } from "./Parts";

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
    <Table tall label="Changes, Newest First" heads={["When", "What Was Done", "What Changed", ""]}>
      {[...entries].reverse().map((e) => {
        const place = places ? placeOf(view, e) : null;
        const title = titleOf(control, e);
        return (
          <Row key={e.id}>
            <Cell className="kc-when"><p>{formatDay(e.on)}</p><p className="kc-soft kc-small">{e.who}</p></Cell>
            <Named>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="font-bold">{title}</span>{wasUndone(control, e) ? <Tag>Undone</Tag> : null}</span>
              {place ? <Link href={place.href} className="kc-link kc-small">{place.label}</Link> : null}
            </Named>
            <Cell>
              <FromTo before={e.after ? e.before : ""} after={e.after} />
              {e.reason ? <p className={e.after ? "mt-1" : undefined}><span className="kc-soft">Written: </span>{e.reason}</p> : null}
            </Cell>
            <Cell end>
              {canUndo(control, e) ? <Button variant="secondary" size="desk" className="max-md:mt-2.5" leadingIcon={<Undo2 className="h-4 w-4" />} aria-label={`Undo: ${title}, ${formatDay(e.on)}`} onClick={() => onDone(act((c, today) => undo(c, e.id, today)) ? { text: "Undone. It is as it was before." } : { text: "That was already undone, in another tab." })}>Undo</Button> : null}
            </Cell>
          </Row>
        );
      })}
    </Table>
  );
}

export function ChangeHistory() {
  const { control } = useControl();
  const [done, setDone] = useState<Done>(null);
  return (
    <Wide title="Change History" lead="Everything done in Krama Control, newest first. Nothing can be taken out of it. An undone change stays, with a new line that says so." notes={done ? <DoneNote done={done} onUndone={setDone} /> : null}>
      <HistoryList entries={control.entries} empty="Nothing has been done yet. Every decision, correction and code sent will be listed here." onDone={setDone} places />
    </Wide>
  );
}
