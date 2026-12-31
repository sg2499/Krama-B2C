"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, LockKeyhole } from "lucide-react";
import { Maths } from "@/components/path/Maths";
import { Button } from "@/components/ui/Button";
import { formatDay } from "@/lib/dates";
import { around, firstOpen, keyIn, type Reviewed } from "@/lib/control/oneOpen";
import { openWords, QUESTION_BACK, QUESTION_RIGHT, judgeReply, noteWorry, readWorry, REPLY_RIGHT, REPLY_WORDS, settleQuestion } from "@/lib/control/record";
import { ago, dayAndAge, HIDDEN, hideNames, type Dispute, type Family, type Talk, type Words, type Worry } from "@/lib/control/view";
import { answerText } from "@/lib/sampleMarking";
import { useControl } from "./ControlStore";
import { Beside, BuddyIsOff, CantRead, DoneNote, NO_NAMES, Note, ReasonDialog, Tag, type Done } from "./Parts";

// ------------------------------------------------------------- shared pieces
/** Which items have been opened with a reason. It lasts only while this page is
 *  open, so coming back another day needs a reason again. */
function useOpened() {
  const [opened, setOpened] = useState<readonly string[]>([]);
  return { isOpen: (key: string) => opened.includes(key), open: (key: string) => setOpened((o) => [...o, key]), close: (key: string) => setOpened((o) => o.filter((k) => k !== key)) };
}

/** Which one is open (lib/control/oneOpen.ts), and the way to it for a person who
 *  uses the keyboard or hears the page. */
function useOne<T extends Reviewed>(items: readonly T[]) {
  const [key, setKey] = useState<string | null>(() => firstOpen(items));
  const [asked, setAsked] = useState(0);
  const box = useRef<HTMLElement>(null);
  // Before anything is painted, so no other child's words flash by first.
  useLayoutEffect(() => {
    const to = keyIn(window.location.hash);
    if (!to) return;
    window.history.replaceState(null, "", window.location.pathname);
    setKey(to);
    setAsked((n) => n + 1);
  }, []);
  useEffect(() => {
    if (!asked) return;
    box.current?.focus({ preventScroll: true });
    const top = box.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > window.innerHeight / 2) box.current?.scrollIntoView();
  }, [asked]);
  return {
    key,
    box,
    now: around(items, key),
    /** Moves the reader to it, unless they are pressing through with the arrows. */
    choose: (to: string, stay = false) => {
      setKey(to);
      if (!stay) setAsked(asked + 1);
    },
  };
}

type Says<T> = {
  /** What waits, and what is done: the two lists' names. */
  waitingName: string;
  doneName: string;
  /** Said when nothing waits, and when the one a link led to isn't there. */
  none: string;
  gone: string;
  before: string;
  next: string;
  /** What a person who hears the page is told is open. */
  label: (item: T) => string;
  /** Two lines in a list. Names Krama knows are never in them. */
  short: (item: T) => { words: string; line: string };
};

/** A page of things to look at: the lists in the pale pane, and one of them open. */
function Review<T extends Reviewed>({ says, one, title, lead, first, after, notes, onChoose, children }: {
  says: Says<T>;
  one: ReturnType<typeof useOne<T>>;
  title: string;
  lead: string;
  /** Said before what waits. */
  first?: React.ReactNode;
  /** What a person who works here has to know, at the foot of the pane. */
  after: React.ReactNode;
  notes: React.ReactNode;
  onChoose: () => void;
  /** `onward`: the button to the next one that waits, once this one is done. */
  children: (item: T, onward: React.ReactNode) => React.ReactNode;
}) {
  const choose = (key: string, stay?: boolean) => {
    onChoose();
    one.choose(key, stay);
  };
  const { waiting, done, item, group, at, before, next } = one.now;
  const list = (name: string, of: readonly T[]) => (
    <>
      <h2 className="kc-h2">{name}{" "}<span className="kc-count">{of.length}</span></h2>
      {of.length ? (
        <ul aria-label={name} className="kc-queue">
          {of.map((i) => {
            const { words, line } = says.short(i);
            return (
              <li key={i.key}>
                <button type="button" aria-current={i.key === one.key ? "true" : undefined} onClick={() => choose(i.key)}>
                  <strong className="line-clamp-1">{words}</strong>
                  <span className="kc-queue-line">{line}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </>
  );
  const onward = one.now.onward ? (
    <Button size="desk" variant={item ? "secondary" : "primary"} onClick={() => choose(one.now.onward!)}>Open the Next One</Button>
  ) : null;
  return (
    <Beside
      title={title}
      lead={lead}
      notes={notes}
      side={<>{first}<div className={first ? "kc-waiting mt-6" : "kc-waiting"}>{list(says.waitingName, waiting)}</div></>}
      after={<>{done.length ? <div className="kc-list">{list(says.doneName, done)}</div> : null}{after}</>}
    >
      {item ? (
        <>
          {/* On a narrow window, in place of the list. */}
          <div className="kc-pager">
            <button type="button" aria-label={says.before} aria-disabled={!before} onClick={() => before && choose(before, true)}><ChevronLeft className="h-5 w-5" aria-hidden /></button>
            <p role="status" className="font-bold">{item.done ? says.doneName : says.waitingName}, {at + 1} of {group.length}</p>
            <button type="button" aria-label={says.next} aria-disabled={!next} onClick={() => next && choose(next, true)}><ChevronRight className="h-5 w-5" aria-hidden /></button>
          </div>
          <article key={item.key} ref={one.box} tabIndex={-1} aria-label={says.label(item)} className="kc-item">
            {children(item, onward)}
          </article>
        </>
      ) : (
        <article ref={one.box} tabIndex={-1} className="kc-item pt-7">
          <p className="kc-h2">{one.key === null ? (waiting.length ? `${says.waitingName}: ${waiting.length}` : says.none) : says.gone}</p>
          {onward ? <div className="mt-5">{onward}</div> : null}
        </article>
      )}
    </Beside>
  );
}

function Said({ who, children, size = "middle" }: { who: string; children: React.ReactNode; size?: "large" | "middle" | "plain" }) {
  return (
    <div className="kc-said">
      <p className="kc-who">{who}</p>
      <div className={size === "large" ? "kc-large" : size === "middle" ? "kc-middle" : "kc-plain"}>{children}</div>
    </div>
  );
}

/** Names Krama knows are taken out until a reason is written. */
function words(text: string, family: Family, open: boolean): string {
  return text ? (open ? text : hideNames(text, family)) : "Nothing just before it.";
}

function Whose({ family, talk, onHide }: { family: Family; talk?: Talk; onHide: () => void }) {
  return (
    <div className="kc-whose">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="leading-relaxed"><strong className="font-bold">{family.child}</strong>, whose parent is {family.parent}</p>
        <Link href={`/control/families/${family.id}`} className="kc-link">Open the Family</Link>
      </div>
      {talk ? (
        <ol aria-label="The Conversation" className="kc-talk">
          {talk.map((line, i) => (
            <li key={i}>
              <span>{line.from === "child" ? family.child : "The Buddy"}</span>
              <span>{line.text}</span>
            </li>
          ))}
        </ol>
      ) : null}
      <Button variant="secondary" size="desk" className="mt-4" onClick={onHide}>Hide Again</Button>
    </div>
  );
}

const lock = <LockKeyhole className="h-4 w-4" />;

/** The one way to see whose words these are. The reason is kept for good. */
function OpenDialog({ item, shown, onOpened, onClose }: { item: { key: string }; shown: string; onOpened: (key: string) => void; onClose: () => void }) {
  const { act } = useControl();
  const conversation = shown !== "Name Shown";
  return (
    <ReasonDialog title={conversation ? "See the Conversation" : "See Whose It Is"} label="Why Do You Need to See This?" action={conversation ? "Show the Conversation" : "Show the Name"} onClose={onClose} onDone={(reason) => {
      if (act((c, today) => openWords(c, item.key, shown, reason, today))) onOpened(item.key);
      onClose();
    }}>
      <p>{conversation ? "This shows whose words these are, and the messages around them. They hide again when you leave this page." : "This shows which child reported the question. It hides again when you leave this page."}</p>
    </ReasonDialog>
  );
}

// ---------------------------------------------------------- worrying messages
export function WorryingMessages() {
  const { view, act } = useControl();
  const [done, setDone] = useState<Done>(null);
  const [asking, setAsking] = useState<{ what: "read" | "note" | "open"; item: Worry } | null>(null);
  const opened = useOpened();
  const one = useOne(view.worries);
  const close = () => setAsking(null);
  return (
    <>
      <Review
        one={one}
        onChoose={() => setDone(null)}
        title="Worrying Messages"
        lead="What a child wrote when the Buddy heard they may be hurt or in danger. These come before everything else."
        says={{
          waitingName: "To Read",
          doneName: "Read",
          none: "Nothing is waiting to be read.",
          gone: "This message isn’t in this browser’s record any more.",
          before: "The Message Before",
          next: "The Next Message",
          label: (w) => `Worrying message, ${dayAndAge(w.on, view.today)}`,
          short: (w) => ({ words: words(w.wrote, w.family, false), line: `Written ${dayAndAge(w.on, view.today)}` }),
        }}
        first={
          <div className="kc-undecided">
            <p className="font-bold">Not Decided Yet</p>
            <p className="mt-1">Who at Krama must act, how fast, whether a parent is told, and when the law asks us to report it. Our lawyer will settle this before any child joins.</p>
            <p className="mt-1.5 font-bold text-coral-800">Until then, don’t contact the family from here.</p>
          </div>
        }
        after={<p>The Buddy listens with a list of words, and the list misses things. <strong className="font-bold">An empty page doesn’t mean that every child is safe.</strong> In this outline the messages come only from what is typed on the sample child’s screens in this browser. None is invented.</p>}
        notes={
          <>
            <CantRead />
            <BuddyIsOff>Nothing new can come in here while it is off. What came before stays.</BuddyIsOff>
            <DoneNote done={done} onUndone={setDone} />
          </>
        }
      >
        {(w, onward) => (
          <>
            <div className={w.done ? "kc-item-head" : "on-ink kc-item-head kc-item-unread"}><strong>{w.done ? "Read by Krama" : "Not Read Yet"}</strong><span>Written {dayAndAge(w.on, view.today)}</span></div>
            <Said who="The Child Wrote" size="large">{words(w.wrote, w.family, opened.isOpen(w.key))}</Said>
            <Said who="The Buddy Answered">{words(w.said, w.family, opened.isOpen(w.key))}</Said>
            {opened.isOpen(w.key) ? <Whose family={w.family} talk={w.talk} onHide={() => opened.close(w.key)} /> : null}
            {w.done ? (
              <div className="kc-said">
                <p className="font-bold">What Was Done</p>
                <ul className="mt-1 grid gap-1.5">
                  {[w.done, ...w.notes].map((n) => (
                    <li key={n.id}><span className="kc-soft">{formatDay(n.on)}:</span> {n.reason}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="kc-actions">
              {w.done ? <Button size="desk" variant="secondary" onClick={() => setAsking({ what: "note", item: w })}>Add a Note</Button> : <Button size="desk" onClick={() => setAsking({ what: "read", item: w })}>I Have Read This</Button>}
              {opened.isOpen(w.key) ? null : <Button size="desk" variant="secondary" leadingIcon={lock} onClick={() => setAsking({ what: "open", item: w })}>See the Conversation</Button>}
              {onward}
            </div>
          </>
        )}
      </Review>

      {asking?.what === "open" ? <OpenDialog item={asking.item} shown="Name and Conversation Shown" onOpened={opened.open} onClose={close} /> : null}
      {asking?.what === "read" ? (
        <ReasonDialog title="I Have Read This" label="What Has Been Done?" hint={`Say it even if it is “Nothing yet, and why”. ${NO_NAMES}`} action="Record It" onClose={close} onDone={(note) => {
          const entry = act((c, today) => readWorry(c, asking.item.key, note, today));
          setDone({ text: entry ? "Recorded. It stays on this page, under Read." : "This was already read, in another tab." });
          close();
        }}>
          <p>This records, with today’s date, that Krama knew. It can’t be undone.</p>
        </ReasonDialog>
      ) : null}
      {asking?.what === "note" ? (
        <ReasonDialog title="Add a Note" label="What Has Been Done Since?" action="Add the Note" onClose={close} onDone={(note) => {
          act((c, today) => noteWorry(c, asking.item.key, note, today));
          setDone({ text: "The note is added." });
          close();
        }} />
      ) : null}
    </>
  );
}

// ------------------------------------------------------------ flagged replies
export function FlaggedReplies() {
  const { view, act } = useControl();
  const [done, setDone] = useState<Done>(null);
  const [asking, setAsking] = useState<{ what: "words" | "open"; item: Words } | null>(null);
  const opened = useOpened();
  const one = useOne(view.replies);
  const close = () => setAsking(null);
  const ended = (entry: ReturnType<typeof act>, text: string) => setDone(entry ? { text, entry } : { text: "This was already judged, in another tab." });
  return (
    <>
      <Review
        one={one}
        onChoose={() => setDone(null)}
        title="Flagged Replies"
        lead="Replies of the Buddy’s that a child or a parent said don’t look right."
        says={{
          waitingName: "To Judge",
          doneName: "Judged",
          none: "No flagged reply is waiting.",
          gone: "This reply isn’t in this browser’s record any more.",
          before: "The Reply Before",
          next: "The Next Reply",
          label: (r) => `Flagged reply, ${dayAndAge(r.on, view.today)}`,
          short: (r) => ({ words: words(r.wrote, r.family, false), line: r.done ? r.done.after : `Written ${dayAndAge(r.on, view.today)}` }),
        }}
        after={<><p>The words that need changing go to the academic reviewer. Nobody edits a child’s record.</p><p>Where you see {HIDDEN}, Krama took out a name it knows. A child may still have written another one.</p></>}
        notes={
          <>
            <CantRead />
            <DoneNote done={done} onUndone={setDone} />
          </>
        }
      >
        {(r, onward) => (
          <>
            <div className="kc-item-head"><span>Written {dayAndAge(r.on, view.today)}</span>{r.done ? <Tag>{r.done.after}</Tag> : null}</div>
            <Said who="The Child Wrote">{words(r.wrote, r.family, opened.isOpen(r.key))}</Said>
            <Said who="The Buddy Answered, and the Child Flagged It" size="large">{words(r.said, r.family, opened.isOpen(r.key))}</Said>
            {r.done?.reason ? <Said who="What Should Change">{r.done.reason}</Said> : null}
            {opened.isOpen(r.key) ? <Whose family={r.family} talk={r.talk} onHide={() => opened.close(r.key)} /> : null}
            <div className="kc-actions">
              {r.done ? null : (
                <>
                  <Button size="desk" variant="secondary" onClick={() => ended(act((c, today) => judgeReply(c, r.key, REPLY_RIGHT, "", today)), "Recorded: The Reply Was Right.")}>The Reply Was Right</Button>
                  <Button size="desk" variant="secondary" onClick={() => setAsking({ what: "words", item: r })}>The Words Need Changing</Button>
                </>
              )}
              {onward}
              {opened.isOpen(r.key) ? null : <Button size="desk" variant="ghost" leadingIcon={lock} onClick={() => setAsking({ what: "open", item: r })}>See the Conversation</Button>}
            </div>
          </>
        )}
      </Review>
      {asking?.what === "open" ? <OpenDialog item={asking.item} shown="Name and Conversation Shown" onOpened={opened.open} onClose={close} /> : null}
      {asking?.what === "words" ? (
        <ReasonDialog title="Change These Words" label="What Should Change?" action="Record It" onClose={close} onDone={(note) => {
          ended(act((c, today) => judgeReply(c, asking.item.key, REPLY_WORDS, note, today)), "Recorded: The Words Need Changing.");
          close();
        }}>
          <p>Your note goes to the academic reviewer with the reply. The Buddy’s words change only when the reviewer has approved new ones.</p>
        </ReasonDialog>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------- disputed questions
export function DisputedQuestions() {
  const { view, act } = useControl();
  const [done, setDone] = useState<Done>(null);
  const [asking, setAsking] = useState<{ what: "back" | "open"; item: Dispute } | null>(null);
  const opened = useOpened();
  const one = useOne(view.disputes);
  const close = () => setAsking(null);
  const ended = (entry: ReturnType<typeof act>, text: string) => setDone(entry ? { text, entry } : { text: "This was already settled, in another tab." });
  return (
    <>
      <Review
        one={one}
        onChoose={() => setDone(null)}
        title="Disputed Questions"
        lead="Questions a child said look wrong. A child’s mark never changes here."
        says={{
          waitingName: "To Settle",
          doneName: "Settled",
          none: "No disputed question is waiting.",
          gone: "This question isn’t in this browser’s record any more.",
          before: "The Question Before",
          next: "The Next Question",
          label: (d) => `Disputed question, ${dayAndAge(d.on, view.today)}`,
          short: (d) => ({ words: d.reason, line: [d.skill, d.done ? d.done.after : ago(d.on, view.today)].filter(Boolean).join(", ") }),
        }}
        after={<p>Fixed rules mark every answer. A question that is wrong is taken out for everyone.</p>}
        notes={
          <>
            <CantRead />
            <DoneNote done={done} onUndone={setDone} />
          </>
        }
      >
        {(d, onward) => (
          <>
            <div className="kc-item-head"><span>Reported {dayAndAge(d.on, view.today)}</span><span>{d.skill}</span>{d.done ? <Tag>{d.done.after}</Tag> : null}</div>
            <Said who="The Question" size="large">{d.question ? <Maths>{d.question.prompt}</Maths> : "This question is no longer in the course."}</Said>
            <Said who="The Child Says"><span className="font-bold">{d.reason}</span></Said>
            <dl className="kc-two">
              <div><dt className="kc-who">The Child’s Answer Then</dt><dd><Maths>{d.given === null ? "None yet" : d.question ? answerText(d.question, d.given) : d.given}</Maths></dd></div>
              {d.question ? <div className="kc-ours"><dt className="kc-who">Our Answer</dt><dd><Maths>{answerText(d.question, d.question.answer)}</Maths></dd></div> : null}
            </dl>
            {d.question ? <Said who="Our Working" size="plain"><Maths>{d.question.working}</Maths></Said> : null}
            {d.alsoBy ? <p className="kc-said font-bold">{d.alsoBy === 1 ? "One other child has" : `${d.alsoBy} other children have`} reported this question too.</p> : null}
            {d.done?.reason ? <Said who="What Is Wrong With It">{d.done.reason}</Said> : null}
            {opened.isOpen(d.key) ? <Whose family={d.family} onHide={() => opened.close(d.key)} /> : null}
            <div className="kc-actions">
              {d.done ? null : (
                <>
                  <Button size="desk" variant="secondary" onClick={() => ended(act((c, today) => settleQuestion(c, d.key, QUESTION_RIGHT, "", today)), "Recorded: The Question Is Right.")}>The Question Is Right</Button>
                  <Button size="desk" variant="secondary" onClick={() => setAsking({ what: "back", item: d })}>Send It Back</Button>
                </>
              )}
              {onward}
              {opened.isOpen(d.key) ? null : <Button size="desk" variant="ghost" leadingIcon={lock} onClick={() => setAsking({ what: "open", item: d })}>See Whose It Is</Button>}
            </div>
          </>
        )}
      </Review>
      {asking?.what === "open" ? <OpenDialog item={asking.item} shown="Name Shown" onOpened={opened.open} onClose={close} /> : null}
      {asking?.what === "back" ? (
        <ReasonDialog title="Send It Back" label="What Is Wrong With It?" action="Send It Back" onClose={close} onDone={(note) => {
          ended(act((c, today) => settleQuestion(c, asking.item.key, QUESTION_BACK, note, today)), "Recorded: the question goes back to the academic reviewer.");
          close();
        }}>
          <p>In the finished product no child is asked this question again until the reviewer has approved it, and the answers to it stop counting.</p>
          <Note>In this outline your decision is kept, and the child’s screens don’t change.</Note>
        </ReasonDialog>
      ) : null}
    </>
  );
}
