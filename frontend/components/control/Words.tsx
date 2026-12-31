"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { GROUPS, countLines, everyWord, findWords, type WordGroup } from "@/lib/control/words";
import { Find } from "./Families";
import { Empty, Tag, Wide } from "./Parts";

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
    <Wide
      title="What the Buddy Can Say"
      lead="Every line, in English and Hinglish. All of them are drafts."
      up={{ href: "/control/settings/buddy", name: "Buddy" }}
      beside={<Find label="Find a Line" hint="Any words in it, or when it is said" value={typed} onChange={(v) => {
        setTyped(v);
        setShown(AT_ONCE);
      }} maxLength={80} />}
    >
      <p className="pt-6 leading-normal">The academic reviewer has not approved one yet. A hint is not here, because the Buddy reads it out from the course, word for word.</p>
      <div className="pt-5">
        <ChoiceChips<WordGroup | "all"> legend="When It Is Said" name="when" options={[{ value: "all", label: "All" }, ...GROUPS.map((g) => ({ value: g.id, label: g.name }))]} selected={[group]} onToggle={(g) => {
          setGroup(g);
          setShown(AT_ONCE);
        }} />
      </div>
      <p role="status" className="kc-soft mb-3 mt-6 font-bold tabular-nums">{count === total ? `${total} lines` : `${count} of ${total} lines`}</p>
      {found.length ? (
        <ul>
          {found.slice(0, shown).map((s) => (
            <li key={s.id} className="border-t border-line py-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <h2 className="text-[1.0625rem] font-bold">{s.when}</h2>
                {s.inCheck ? <Tag>While a Check Is Open</Tag> : null}
                <Tag tone="waiting">Draft</Tag>
              </div>
              <ol className="mt-1 divide-y divide-line">
                {s.lines.map((l, i) => (
                  <li key={i} className="grid gap-x-6 gap-y-1.5 py-3 leading-normal last:pb-0 md:grid-cols-2">
                    <p className={l.hi ? "" : "md:col-span-2"}>{l.en}</p>
                    {l.hi ? <p lang="hi-Latn" className="kc-soft">{l.hi}</p> : null}
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ul>
      ) : <Empty>No line has those words. Try fewer of them, or choose All.</Empty>}
      {found.length > shown ? <Button variant="secondary" size="desk" className="mt-6" onClick={() => setShown(shown + AT_ONCE)}>Show More</Button> : null}
    </Wide>
  );
}
