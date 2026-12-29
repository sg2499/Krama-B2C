"use client";

import { useEffect, useRef, useState } from "react";
import { Flag, SendHorizontal } from "lucide-react";
import { BuddySays } from "@/components/buddy/BuddySays";
import { CallButtons } from "@/components/buddy/CallButtons";
import { Maths } from "@/components/path/Maths";
import { ReadAloud } from "@/components/ui/ReadAloud";
import type { BuddyMood } from "@/components/brand/Buddy";
import { HELPLINE_LINES, helplines } from "@/lib/buddy";
import { chipsAt, type Place } from "@/lib/chips";
import { useHome, type ChatLine } from "@/lib/store";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Scrolls only the box the conversation is in. scrollIntoView would also move
 *  the dialog around it and push its Close button out of sight. */
function bringToTop(message: HTMLElement | null) {
  if (!message) return;
  let box = message.parentElement;
  while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
  // On the Buddy's own page the top bar stays put, and nothing may hide under it.
  const bar = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  const above = box ? box.getBoundingClientRect().top : bar;
  (box ?? window).scrollBy({ top: message.getBoundingClientRect().top - above - 16, behavior: "smooth" });
}

/** Keeps whatever is reached with the Tab key clear of the message box and the
 *  Call buttons, which stay in place over the conversation. */
const CLEAR_OF_BOX = "[&_a]:scroll-mb-52 [&_button]:scroll-mb-52";

/** The conversation, wherever it is opened: on the Buddy's own page or in the
 *  panel beside a question. */
export function BuddyTalk({ place, hello, from = 0, action, sticky, canAsk }: {
  place: Place;
  /** What the Buddy says when it is opened here. */
  hello: string;
  /** Show the conversation from this message on. */
  from?: number;
  action?: React.ReactNode;
  /** Classes that hold the box in view on this surface. */
  sticky: string;
  /** The question that belongs to the skill on the page. */
  canAsk?: Record<Language, string>;
}) {
  const { chat, say, flag, language, mode, dangerToday } = useHome();
  const [text, setText] = useState("");
  const latest = useRef<HTMLParagraphElement>(null);
  const seen = useRef(chat.length);
  // While a check is open, what was said before it is put away: an old reply is
  // help too. Anything typed during the check is still answered.
  const [checkFrom] = useState(chat.length);
  const lines = chat.slice(mode === "check" ? Math.max(from, checkFrom) : from);
  const lastSaid = lines.findLast((line) => line.from === "child")?.id;
  // "Tell me a joke" is not for a child who has said they are in danger today.
  // They can still type anything.
  const urgent = dangerToday || lines.slice(-4).some((line) => line.tone === "danger");
  // From the whole conversation, not only what is shown here: a child who closed
  // this and opened it again to make the call must find the buttons waiting.
  const numbers = helplines(chat, dangerToday);
  const pinnedFrom = dangerToday ? 0 : numbers.length ? chat.at(-HELPLINE_LINES)?.id ?? 0 : Infinity;
  const chips = chipsAt(mode === "check" ? "check" : mode === "start" ? "start" : place, language, canAsk);

  useEffect(() => {
    // To the child's own message, so a reply is always read from its first word.
    if (chat.length > seen.current) bringToTop(latest.current);
    seen.current = chat.length;
  }, [chat.length]);

  const send = (message: string) => {
    const clean = message.trim();
    if (!clean) return;
    say(clean);
    setText("");
  };
  const rest: BuddyMood = mode === "check" ? "waiting" : "ready";

  return (
    <div className="flex flex-col">
      <div className={cn("grid gap-5", CLEAR_OF_BOX)} role="log" aria-label="Messages with Krama Buddy">
        <div>
          <BuddySays mood={rest}>{hello}</BuddySays>
          {action}
        </div>
        {lines.map((line) =>
          line.from === "child" ? (
            <ChildSaid key={line.id} ref={line.id === lastSaid ? latest : undefined}>{line.text}</ChildSaid>
          ) : (
            <Reply key={line.id} line={line} pinned={line.id >= pinnedFrom} mood={line.tone === "maths" ? "thinking" : line.key === "happy" ? "proud" : rest === "waiting" && line.tone === "steer" ? "waiting" : "ready"} onFlag={() => flag(line.id)} />
          ),
        )}
      </div>

      {urgent ? null : (
        <div className={cn("mt-5 flex flex-wrap gap-2", CLEAR_OF_BOX)} role="group" aria-label="Things You Can Say">
          {chips.map((chip) => (
            <button key={chip} type="button" onClick={() => send(chip)} className="min-h-11 rounded-full border border-line-strong bg-surface px-4 py-2 text-left text-sm font-semibold hover:border-brand-400">
              {chip}
            </button>
          ))}
        </div>
      )}
      <div className="h-24 shrink-0" aria-hidden />

      <div className={cn("sticky -mt-16 pt-3", sticky)}>
        <CallButtons numbers={numbers} className="mb-2.5" />
        <form
          className="flex items-center gap-2 rounded-full border border-line-field bg-surface p-1.5 shadow-card focus-within:border-brand-500"
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
        >
          <label htmlFor="message" className="sr-only">
            Message to Krama Buddy
          </label>
          <input
            id="message"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={400}
            autoComplete="off"
            placeholder={language === "english" ? "Tell me anything" : "Kuch bhi batao"}
            className="h-11 min-w-0 flex-1 rounded-full bg-transparent px-4 text-base outline-hidden"
          />
          <button type="submit" disabled={!text.trim()} aria-label="Send" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-700 text-white hover:bg-brand-800 disabled:bg-ink-200 disabled:text-content-subtle">
            <SendHorizontal className="h-5 w-5" aria-hidden />
          </button>
        </form>
      </div>
    </div>
  );
}

/** What was written before the Buddy was turned off: every message, to read. A
 *  reply can still be flagged, and one that gave a number still has its
 *  button. */
export function OldMessages() {
  const { chat, flag } = useHome();
  return (
    <div className="grid gap-5" role="group" aria-label="Messages with Krama Buddy">
      {chat.map((line) => (line.from === "child" ? <ChildSaid key={line.id}>{line.text}</ChildSaid> : <Reply key={line.id} line={line} pinned={false} mood="ready" onFlag={() => flag(line.id)} />))}
    </div>
  );
}

function ChildSaid({ children, ref }: { children: string; ref?: React.Ref<HTMLParagraphElement> }) {
  return (
    <p ref={ref} className="ml-auto max-w-[85%] rounded-3xl rounded-br-md bg-brand-700 px-4 py-3 leading-relaxed text-white [overflow-wrap:anywhere] sm:px-5">
      <span className="sr-only">You said: </span>
      {children}
    </p>
  );
}

function Reply({ line, mood, pinned, onFlag }: {
  line: ChatLine;
  mood: BuddyMood;
  /** Its Call buttons are already held above the message box. */
  pinned: boolean;
  onFlag: () => void;
}) {
  const { language } = useHome();
  const urgent = line.tone === "danger" || line.tone === "care";
  return (
    <div>
      <BuddySays mood={mood}>
        <span className={cn(urgent && "font-medium")}>
          <Maths>{line.text}</Maths>
        </span>
        {pinned ? null : <CallButtons numbers={helplines([line])} className="mt-3" />}
      </BuddySays>
      <div className="ml-12 mt-1 flex flex-wrap items-center sm:ml-14">
        <ReadAloud text={line.text} language={line.key === "hint" ? "english" : language} />
        {line.flagged ? (
          <p role="status" className="px-3 text-sm font-semibold text-jade-700">Thank you. Krama will read this reply.</p>
        ) : (
          <button type="button" onClick={onFlag} className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-content-subtle hover:bg-surface-sunken hover:text-content">
            <Flag className="h-4 w-4" aria-hidden />
            This Doesn’t Look Right
          </button>
        )}
      </div>
    </div>
  );
}
