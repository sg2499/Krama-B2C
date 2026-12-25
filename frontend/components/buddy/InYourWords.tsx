"use client";

import { useState } from "react";
import { BuddySays } from "@/components/buddy/BuddySays";
import { CallButtons } from "@/components/buddy/CallButtons";
import { useLine } from "@/components/buddy/useLine";
import { TalkWords } from "@/components/shell/TalkToSomeone";
import { Button } from "@/components/ui/Button";
import { helplines } from "@/lib/buddy";
import { TALK_TO_SOMEONE } from "@/lib/plain";
import { useHome } from "@/lib/store";
import type { Skill } from "@/lib/types";

/** The child explains the idea to the Buddy. Nobody marks it, it can be left
 *  out, and it is shown back only after a check, never before one. Without the
 *  Buddy it isn't here: a child may write something serious in any box, and
 *  nobody would answer. */
export function InYourWords({ skill }: { skill: Skill }) {
  const { tellHow, ownWords, chat, today, withBuddy, unanswered } = useHome();
  const [text, setText] = useState("");
  const [reply, setReply] = useState("");
  const [told, setTold] = useState(false);
  const [toldBefore] = useState(() => Boolean(ownWords[skill.id]));
  const ask = useLine("explain-ask", `explain:${skill.id}:${today}`, { title: skill.title });
  const said = reply ? chat.findLast((line) => line.from === "buddy" && line.text === reply) : undefined;
  const numbers = helplines(said ? [said] : []);
  // The Buddy went just after the child wrote something serious here, or before
  // it could answer. A person's number stays in its place.
  if (!withBuddy && told && (numbers.length || unanswered))
    return (
      <section aria-label={TALK_TO_SOMEONE.title} className="mt-8 rounded-3xl border border-line bg-surface p-5">
        <TalkWords />
      </section>
    );
  if (toldBefore || !withBuddy) return null;
  return (
    <section aria-label="In Your Own Words" className="mt-8 rounded-3xl border border-line bg-surface p-5">
      <BuddySays>{ask}</BuddySays>
      <div aria-live="polite">{reply ? <p className="mt-4 leading-relaxed">{reply}</p> : null}</div>
      <CallButtons numbers={numbers} className="mt-4" />
      {reply ? null : (
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim()) return;
            setTold(true);
            setReply(tellHow(skill.id, text.trim()));
          }}
        >
          <label className="block">
            <span className="mb-2 block font-semibold">In Your Own Words</span>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={400} className="w-full rounded-2xl border border-line-field bg-surface p-3.5 text-base leading-relaxed" />
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button type="submit" variant="secondary" disabled={!text.trim()}>
              Tell the Buddy
            </Button>
            <p className="text-sm text-content-muted">Not marked. You can skip this.</p>
          </div>
        </form>
      )}
    </section>
  );
}

/** The child's own words, read back once the check is over. */
export function YouSaid({ skillId, step }: { skillId: string; step: string }) {
  const { ownWords, withBuddy } = useHome();
  const words = ownWords[skillId];
  const line = useLine(words ? "explain-back" : null, `said:${skillId}:${step}`);
  if (!words || !withBuddy) return null;
  return (
    <section aria-label="What You Said" className="mt-6">
      <BuddySays>
        <p>{line}</p>
        <blockquote className="mt-3 border-l-4 border-saffron-300 pl-4 font-semibold [overflow-wrap:anywhere]">{words}</blockquote>
      </BuddySays>
    </section>
  );
}
