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

/** The conversation, wherever it is opened: on the Buddy's own page, which is
 *  the night, or in the panel beside a question, which is white. */
export function BuddyTalk({ place, hello, from = 0, action, sticky, canAsk, onNight = false, before = false }: {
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
  /** On the Buddy's own page. Its hello is the heading there until something has
   *  been said, unless a number to call is waiting: then it is only a line. */
  onNight?: boolean;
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
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
    // The button that opened them is gone. The keyboard goes on from here.
    if (document.activeElement === document.body) talk.current?.focus({ preventScroll: true });
  }, [hasOld]);

  const asHeading = onNight && lines.length + old.length === 0 && numbers.length === 0;
  const send = (message: string) => {
    const clean = message.trim();
    if (!clean) return;
    say(clean);
    setText("");
  };
  const rest: BuddyMood = mode === "check" ? "waiting" : "ready";
  const told = (line: ChatLine) =>
    line.from === "child" ? (
      <ChildSaid key={line.id} onNight={onNight} ref={line.id === lastSaid ? latest : undefined}>{line.text}</ChildSaid>
    ) : (
      <Reply key={line.id} line={line} onNight={onNight} pinned={line.id >= pinnedFrom} mood={line.tone === "maths" ? "thinking" : line.key === "happy" ? "proud" : rest === "waiting" && line.tone === "steer" ? "waiting" : "ready"} onFlag={() => flag(line.id)} />
    );

  return (
    <div className={cn("flex flex-col", onNight && "flex-1 justify-end")}>
      <div className={cn("grid gap-5", CLEAR_OF_BOX, asHeading && "my-auto", "outline-hidden")} ref={talk} tabIndex={-1} role="log" aria-label="Messages with Krama Buddy">
        {old.map(told)}
        <div>
          {asHeading ? <p className={cn("k-hello", hello.length > 40 && "k-hello-long")}>{hello}</p> : <Bubble onNight={onNight} mood={rest}>{hello}</Bubble>}
          {action}
        </div>
        {lines.map(told)}
      </div>

      {urgent ? null : (
        <div className={cn("mt-5 flex flex-wrap gap-2", CLEAR_OF_BOX)} role="group" aria-label="Things You Can Say">
          {chips.map((chip) => (
            <button key={chip} type="button" onClick={() => send(chip)} className={onNight ? "k-ready-words" : "min-h-11 rounded-full border border-line-strong bg-surface px-4 py-2 text-left text-sm font-semibold hover:border-brand-400"}>
              {chip}
            </button>
          ))}
        </div>
      )}
      <div className={cn("shrink-0", onNight ? "h-4" : "h-24")} aria-hidden />

      <div className={cn("sticky", onNight ? "k-talk-box" : "-mt-16 pt-3", sticky)}>
        <CallButtons numbers={numbers} onNight={onNight} className={onNight ? "mb-4 gap-3" : "mb-2.5"} />
        <form
          className={cn("on-paper flex items-center gap-2 bg-surface text-content focus-within:border-brand-500", onNight ? "k-talk-form" : "rounded-full border border-line-field p-1.5 shadow-card")}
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
            className={cn("min-w-0 flex-1 bg-transparent px-4 outline-hidden", onNight ? "h-12 text-lg placeholder:text-content-subtle" : "h-11 rounded-full text-base")}
          />
          <button type="submit" disabled={!text.trim()} aria-label="Send" className={cn("inline-flex shrink-0 items-center justify-center bg-brand-700 text-white hover:bg-brand-800 disabled:bg-ink-200 disabled:text-content-subtle", onNight ? "h-12 w-12 rounded-2xl" : "h-11 w-11 rounded-full")}>
            <SendHorizontal className="h-5 w-5" aria-hidden />
          </button>
        </form>
      </div>
    </div>
  );
}

/** The Buddy's words. On its own page the face is there already, and large. */
function Bubble({ mood, onNight, children }: { mood: BuddyMood; onNight: boolean; children: React.ReactNode }) {
  if (!onNight) return <BuddySays mood={mood}>{children}</BuddySays>;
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
      {chat.map((line) => (line.from === "child" ? <ChildSaid key={line.id} onNight>{line.text}</ChildSaid> : <Reply key={line.id} line={line} onNight pinned={false} mood="ready" onFlag={() => flag(line.id)} />))}
    </div>
  );
}

function ChildSaid({ children, onNight, ref }: { children: string; onNight: boolean; ref?: React.Ref<HTMLParagraphElement> }) {
  return (
    <p ref={ref} className={cn("ml-auto [overflow-wrap:anywhere]", onNight ? "k-bubble k-bubble-mine" : "max-w-[85%] rounded-3xl rounded-br-md bg-brand-700 px-4 py-3 leading-relaxed text-white sm:px-5")}>
      <span className="sr-only">You said: </span>
      {children}
    </p>
  );
}

function Reply({ line, mood, pinned, onNight, onFlag }: {
  line: ChatLine;
  mood: BuddyMood;
  /** Its Call buttons are already held above the message box. */
  pinned: boolean;
  onNight: boolean;
  onFlag: () => void;
}) {
  const { language } = useHome();
  const urgent = line.tone === "danger" || line.tone === "care";
  return (
    <div>
      <Bubble mood={mood} onNight={onNight}>
        <span className={cn(urgent && "font-medium")}>
          <Maths>{line.text}</Maths>
        </span>
        {pinned ? null : <CallButtons numbers={helplines([line])} onNight={onNight} className="mt-3" />}
      </Bubble>
      <div className={cn("mt-1 flex flex-wrap items-center", onNight ? "gap-x-6 pl-1.5" : "ml-12 sm:ml-14")}>
        <ReadAloud text={line.text} language={line.key === "hint" ? "english" : language} onNight={onNight && "words"} />
        {line.flagged ? (
          <p role="status" className={cn("text-sm font-semibold", onNight ? "py-3 text-jade-200" : "px-3 text-jade-700")}>Thank you. Krama will read this reply.</p>
        ) : (
          <button type="button" onClick={onFlag} className={cn("inline-flex min-h-11 items-center gap-2 font-semibold", onNight ? "text-[0.9375rem] text-white/85 hover:text-white" : "rounded-full px-3 text-sm text-content-subtle hover:bg-surface-sunken hover:text-content")}>
            <Flag className="h-4 w-4" aria-hidden />
            This Doesn’t Look Right
          </button>
        )}
      </div>
    </div>
  );
}
