"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Back } from "@/components/ui/Back";
import { Button } from "@/components/ui/Button";
import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { Field } from "@/components/ui/Field";
import { GROUPS, countLines, everyWord, findWords, type WordGroup } from "@/lib/control/words";
import { cn } from "@/lib/utils";
import { Empty, Head, panel, Tag } from "./Parts";

const AT_ONCE = 12;

/** Every line the Buddy can say, to read and to search. Nothing is changed
 *  here: a line changes only after the academic reviewer has read it. */
export function BuddyWords() {
  const all = useMemo(everyWord, []);
  const [typed, setTyped] = useState("");
  const [group, setGroup] = useState<WordGroup | "all">("all");
  const [shown, setShown] = useState(AT_ONCE);
  const found = findWords(all, typed, group);
  const total = countLines(all);
  const count = countLines(found);
  return (
    <>
      <Back href="/control/settings/buddy">Buddy</Back>
      <div className="mt-2"><Head title="What the Buddy Can Say">Every line in this outline, in English and Hinglish. All of them are drafts: the academic reviewer has not approved one yet. A hint is not here, because the Buddy reads it out from the course, word for word.</Head></div>
      <div className="grid gap-5">
        <Field label="Find a Line" hint="By any words in it, or by when it is said." value={typed} onChange={(v) => {
          setTyped(v);
          setShown(AT_ONCE);
        }} autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={80} className="max-w-md" end={<Search className="pointer-events-none absolute inset-y-0 right-4 my-auto h-5 w-5 text-content-subtle" aria-hidden />} />
        <ChoiceChips<WordGroup | "all"> legend="When It Is Said" name="when" options={[{ value: "all", label: "All" }, ...GROUPS.map((g) => ({ value: g.id, label: g.name }))]} selected={[group]} onToggle={(g) => {
          setGroup(g);
          setShown(AT_ONCE);
        }} />
      </div>
      <p role="status" className="mb-3 mt-6 font-semibold tabular-nums">{count === total ? `${total} lines` : `${count} of ${total} lines`}</p>
      {found.length ? (
        <ul className="grid gap-4">
          {found.slice(0, shown).map((s) => (
            <li key={s.id} className={cn(panel, "p-5")}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <h2 className="font-semibold">{s.when}</h2>
                {s.inCheck ? <Tag>While a Check Is Open</Tag> : null}
                <Tag tone="waiting">Draft</Tag>
              </div>
              <ol className="mt-1 divide-y divide-ink-200">
                {s.lines.map((l, i) => (
                  <li key={i} className="grid gap-x-6 gap-y-1.5 py-3 leading-relaxed last:pb-0 md:grid-cols-2">
                    <p className={l.hi ? "" : "md:col-span-2"}>{l.en}</p>
                    {l.hi ? <p lang="hi-Latn" className="text-content-muted">{l.hi}</p> : null}
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ul>
      ) : <Empty>No line has those words. Try fewer of them, or choose All.</Empty>}
      {found.length > shown ? <Button variant="secondary" className="mt-6" onClick={() => setShown(shown + AT_ONCE)}>Show More</Button> : null}
    </>
  );
}
