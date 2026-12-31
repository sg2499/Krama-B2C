"use client";

import { useEffect, useRef, useState } from "react";
import { Flag, SendHorizontal } from "lucide-react";
import { CallBlocks, CallButtons } from "@/components/buddy/CallButtons";
import { Maths } from "@/components/path/Maths";
import { ReadAloud } from "@/components/ui/ReadAloud";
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

/** The conversation, wherever it is opened: on the Buddy's own page, or in its
 *  window beside a question. Both are the night. */
export function BuddyTalk({ place, hello, from = 0, action, canAsk, inWindow = false, picture, foot, before = false }: {
  place: Place;
  /** What the Buddy says when it is opened here. It is the heading until
   *  something has been said, unless a number to call is waiting: then it is only
   *  a line. */
  hello: string;
  /** Show the conversation from this message on. */
  from?: number;
  action?: React.ReactNode;
  /** The question that belongs to the skill on the page. */
  canAsk?: Record<Language, string>;
  /** The conversation scrolls by itself, and the box to write in stands under it. */
  inWindow?: boolean;
  /** Above the hello, and under the box: only in the window. */
  picture?: React.ReactNode;
  foot?: React.ReactNode;
  /** Show what was said before `from` too, above the hello. */
  before?: boolean;
}) {
  const { chat, say, flag, language, mode, dangerToday } = useHome();
  const [text, setText] = useState("");
  const latest = useRef<HTMLParagraphElement>(null);
  const talk = useRef<HTMLDivElement>(null);
  const seen = useRef(chat.length);
  // While a check is open, what was said before it is put away: an old reply is
  // help too. Anything typed during the check is still answered.
  const [checkFrom] = useState(chat.length);
  const lines = chat.slice(mode === "check" ? Math.max(from, checkFrom) : from);
  const old = before && mode !== "check" ? chat.slice(0, from) : [];
  const lastSaid = lines.findLast((line) => line.from === "child")?.id;
  // "Tell me a joke" is not for a child who has said they are in danger today.
  // They can still type anything.
  const urgent = dangerToday || [...old, ...lines].slice(-4).some((line) => line.tone === "danger");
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
  const hasOld = old.length > 0;
  useEffect(() => {
    // Old messages open above. The newest of them, and any number to call, are at
    // the end, so that is where the page goes.
    if (!hasOld) return;
    const box = inWindow ? talk.current?.closest(".k-window-talk") : null;
    (box ?? window).scrollTo({ top: box ? box.scrollHeight : document.documentElement.scrollHeight, behavior: "instant" });
    // The button that opened them is gone. The keyboard goes on from here.
    if (document.activeElement === document.body) talk.current?.focus({ preventScroll: true });
  }, [hasOld, inWindow]);

  const asHeading = lines.length + old.length === 0 && numbers.length === 0;
  const send = (message: string) => {
    const clean = message.trim();
    if (!clean) return;
    say(clean);
    setText("");
  };
  const told = (line: ChatLine) =>
    line.from === "child" ? (
      <ChildSaid key={line.id} ref={line.id === lastSaid ? latest : undefined}>{line.text}</ChildSaid>
    ) : (
      <Reply key={line.id} line={line} pinned={line.id >= pinnedFrom} onFlag={() => flag(line.id)} />
    );
  const words = (
    <>
      <div className={cn("grid gap-5 outline-hidden", CLEAR_OF_BOX, asHeading && !inWindow && "my-auto")} ref={talk} tabIndex={-1} role="log" aria-label="Messages with Krama Buddy">
        {old.map(told)}
        <div>
          {asHeading ? <p className={cn("k-hello", hello.length > 40 && "k-hello-long")}>{hello}</p> : <Bubble>{hello}</Bubble>}
          {action}
        </div>
        {lines.map(told)}
      </div>
      {urgent ? null : (
        <div className={cn("mt-5 flex flex-wrap gap-2", CLEAR_OF_BOX)} role="group" aria-label="Things You Can Say">
          {chips.map((chip) => (
            <button key={chip} type="button" onClick={() => send(chip)} className="k-ready-words">
              {chip}
            </button>
          ))}
        </div>
      )}
    </>
  );
  const box = (
    <form
      className="on-paper k-talk-form flex items-center gap-2 bg-surface text-content focus-within:border-brand-500"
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
        className="h-12 min-w-0 flex-1 bg-transparent px-4 text-lg outline-hidden placeholder:text-content-subtle"
      />
      <button type="submit" disabled={!text.trim()} aria-label="Send" className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-white hover:bg-brand-800 disabled:bg-ink-200 disabled:text-content-subtle">
        <SendHorizontal className="h-5 w-5" aria-hidden />
      </button>
    </form>
  );

  if (inWindow)
    return (
      <>
        <div className="k-window-talk">
          <div className="k-window-words">
            {picture}
            {words}
          </div>
        </div>
        <div className="k-window-foot">
          <CallBlocks numbers={numbers} />
          {box}
          {foot}
        </div>
      </>
    );
  return (
    <div className="flex flex-1 flex-col justify-end">
      {words}
      <div className="h-4 shrink-0" aria-hidden />
      <div className="k-talk-box sticky">
        <CallButtons numbers={numbers} onNight className="mb-4 gap-3" />
        {box}
      </div>
    </div>
  );
}

/** The Buddy's words. Its face is there already, beside them or above. */
function Bubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="k-bubble">
      <span className="sr-only">Krama Buddy says: </span>
      {children}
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
      {chat.map((line) => (line.from === "child" ? <ChildSaid key={line.id}>{line.text}</ChildSaid> : <Reply key={line.id} line={line} pinned={false} onFlag={() => flag(line.id)} />))}
    </div>
  );
}

function ChildSaid({ children, ref }: { children: string; ref?: React.Ref<HTMLParagraphElement> }) {
  return (
    <p ref={ref} className="k-bubble k-bubble-mine ml-auto [overflow-wrap:anywhere]">
      <span className="sr-only">You said: </span>
      {children}
    </p>
  );
}

function Reply({ line, pinned, onFlag }: {
  line: ChatLine;
  /** Its Call buttons are already held above the message box. */
  pinned: boolean;
  onFlag: () => void;
}) {
  const { language } = useHome();
  const urgent = line.tone === "danger" || line.tone === "care";
  return (
    <div>
      <Bubble>
        <span className={cn(urgent && "font-medium")}>
          <Maths>{line.text}</Maths>
        </span>
        {pinned ? null : <CallButtons numbers={helplines([line])} onNight className="mt-3" />}
      </Bubble>
      <div className="mt-1 flex flex-wrap items-center gap-x-6 pl-1.5">
        <ReadAloud text={line.text} language={line.key === "hint" ? "english" : language} onNight="words" />
        {line.flagged ? (
          <p role="status" className="py-3 text-sm font-semibold text-jade-200">Thank you. Krama will read this reply.</p>
        ) : (
          <button type="button" onClick={onFlag} className="inline-flex min-h-11 items-center gap-2 text-[0.9375rem] font-semibold text-white/85 hover:text-white">
            <Flag className="h-4 w-4" aria-hidden />
            This Doesn’t Look Right
          </button>
        )}
      </div>
    </div>
  );
}
