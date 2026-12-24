"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { Maths } from "@/components/path/Maths";
import { Button } from "@/components/ui/Button";
import { formatDay } from "@/lib/dates";
import { openWords, QUESTION_BACK, QUESTION_RIGHT, judgeReply, noteWorry, readWorry, REPLY_RIGHT, REPLY_WORDS, settleQuestion } from "@/lib/control/record";
import { dayAndAge, HIDDEN, hideNames, type Dispute, type Family, type Talk, type Words, type Worry } from "@/lib/control/view";
import { cn } from "@/lib/utils";
import { answerText } from "@/lib/sampleMarking";
import { useControl } from "./ControlStore";
import { DoneNote, Empty, Head, NO_NAMES, panel, ReasonDialog, Section, Tag, type Done } from "./Parts";
import { Undecided } from "@/components/public/Prose";

// ------------------------------------------------------------- shared pieces
/** Which items have been opened with a reason. It lasts only while this page is
 *  open, so coming back another day needs a reason again. */
function useOpened() {
  const [opened, setOpened] = useState<readonly string[]>([]);
  return { isOpen: (key: string) => opened.includes(key), open: (key: string) => setOpened((o) => [...o, key]), close: (key: string) => setOpened((o) => o.filter((k) => k !== key)) };
}

/** One thing to look at. Today links straight to it, so it takes the focus. */
function Item({ id, label, dark, head, children }: { id: string; label: string; dark?: boolean; head: React.ReactNode; children: React.ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (window.location.hash !== `#${id}`) return;
    box.current?.focus({ preventScroll: true });
    box.current?.scrollIntoView();
    // Once only: after a decision the same thing is drawn again further down.
    window.history.replaceState(null, "", window.location.pathname);
  }, [id]);
  return (
    <article ref={box} id={id} tabIndex={-1} aria-label={label} className={cn(panel, "scroll-mt-20 overflow-hidden lg:scroll-mt-6", dark && "border-2 border-ink-900")}>
      <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1.5 px-5 py-2.5 text-sm font-semibold", dark ? "bg-ink-900 text-white" : "border-b border-ink-200 text-content-muted")}>{head}</div>
      <div className="grid gap-5 p-5">{children}</div>
    </article>
  );
}

function Said({ who, children, strong }: { who: string; children: React.ReactNode; strong?: boolean }) {
  return (
    <div>
      <p className="text-sm text-content-muted">{who}</p>
      <div className={cn("mt-1 leading-relaxed [overflow-wrap:anywhere]", strong ? "text-lg font-semibold" : "")}>{children}</div>
    </div>
  );
}

/** Names Krama knows are taken out until a reason is written. */
function words(text: string, family: Family, open: boolean): string {
  return text ? (open ? text : hideNames(text, family)) : "Nothing just before it.";
}

function Whose({ family, talk, onHide }: { family: Family; talk?: Talk; onHide: () => void }) {
  return (
    <div className="rounded-xl border border-line-brand bg-surface-brand p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="leading-relaxed"><strong className="font-semibold">{family.child}</strong>, whose parent is {family.parent}</p>
        <Link href={`/control/families/${family.id}`} className="inline-flex min-h-11 items-center font-semibold text-content-brand underline underline-offset-4">Open the Family</Link>
      </div>
      {talk ? (
        <ol aria-label="The Conversation" className="mt-3 grid gap-2.5 border-t border-line-brand pt-4">
          {talk.map((line, i) => (
            <li key={i} className="grid gap-0.5 leading-relaxed [overflow-wrap:anywhere] sm:grid-cols-[6.5rem_1fr] sm:gap-3">
              <span className="text-sm font-semibold text-content-muted sm:pt-0.5">{line.from === "child" ? family.child : "The Buddy"}</span>
              <span>{line.text}</span>
            </li>
          ))}
        </ol>
      ) : null}
      <Button variant="secondary" className="mt-4" onClick={onHide}>Hide Again</Button>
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
  const waiting = view.worries.filter((w) => !w.done);
  const read = view.worries.filter((w) => w.done);
  const close = () => setAsking(null);
  const item = (w: Worry) => (
    <li key={w.key}>
      <Item id={w.key} label={`Worrying message, ${dayAndAge(w.on, view.today)}`} dark={!w.done} head={<><span>{w.done ? "Read by Krama" : "Not Read Yet"}</span><span className={w.done ? "" : "text-white/80"}>Written {dayAndAge(w.on, view.today)}</span></>}>
        <Said who="The Child Wrote" strong>{words(w.wrote, w.family, opened.isOpen(w.key))}</Said>
        <Said who="The Buddy Answered">{words(w.said, w.family, opened.isOpen(w.key))}</Said>
        {opened.isOpen(w.key) ? <Whose family={w.family} talk={w.talk} onHide={() => opened.close(w.key)} /> : null}
        {w.done ? (
          <div className="border-t border-ink-200 pt-4">
            <p className="font-semibold">What Was Done</p>
            <ul className="mt-2 grid gap-2">
              {[w.done, ...w.notes].map((n) => (
                <li key={n.id} className="leading-relaxed [overflow-wrap:anywhere]"><span className="text-content-muted">{formatDay(n.on)}:</span> {n.reason}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-3">
          {w.done ? <Button variant="secondary" onClick={() => setAsking({ what: "note", item: w })}>Add a Note</Button> : <Button onClick={() => setAsking({ what: "read", item: w })}>I Have Read This</Button>}
          {opened.isOpen(w.key) ? null : <Button variant="secondary" leadingIcon={lock} onClick={() => setAsking({ what: "open", item: w })}>See the Conversation</Button>}
        </div>
      </Item>
    </li>
  );
  return (
    <>
      <Head title="Worrying Messages">What a child wrote when the Buddy heard that they may be hurt or in danger. These come before everything else.</Head>
      {view.childReadable ? null : <CantRead />}
      <DoneNote done={done} onUndone={setDone} />
      <Undecided>
        <p>Who at Krama must act, how fast, whether a parent is told, and when the law asks us to report it. Our lawyer will settle this before any child joins.</p>
        <p className="font-semibold text-content">Until then, don’t contact the family from here.</p>
      </Undecided>
      <Section title="To Read" count={waiting.length}>
        {waiting.length ? <ul className="grid gap-5">{waiting.map(item)}</ul> : <Empty>Nothing is waiting to be read.</Empty>}
      </Section>
      <p className="mt-5 max-w-prose leading-relaxed text-content-muted">The Buddy listens with a list of words, and the list misses things. <strong className="font-semibold text-content">An empty page doesn’t mean that every child is safe.</strong> In this outline the messages come only from what is typed on the sample child’s screens in this browser. None is invented.</p>
      {read.length ? <Section title="Read" count={read.length}><ul className="grid gap-5">{read.map(item)}</ul></Section> : null}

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

export function CantRead() {
  return (
    <p role="alert" className="mb-6 rounded-2xl border-2 border-ink-900 bg-surface px-5 py-4 leading-relaxed">
      <strong className="font-semibold">The sample child’s record in this browser can’t be read.</strong> Anything written on those screens is missing from these pages.
    </p>
  );
}

// ------------------------------------------------------------ flagged replies
export function FlaggedReplies() {
  const { view, act } = useControl();
  const [done, setDone] = useState<Done>(null);
  const [asking, setAsking] = useState<{ what: "words" | "open"; item: Words } | null>(null);
  const opened = useOpened();
  const waiting = view.replies.filter((r) => !r.done);
  const judged = view.replies.filter((r) => r.done);
  const close = () => setAsking(null);
  const ended = (entry: ReturnType<typeof act>, text: string) => setDone(entry ? { text, entry } : { text: "This was already judged, in another tab." });
  const item = (r: Words) => (
    <li key={r.key}>
      <Item id={r.key} label={`Flagged reply, ${dayAndAge(r.on, view.today)}`} head={<>{r.done ? <Tag>{r.done.after}</Tag> : null}<span>Written {dayAndAge(r.on, view.today)}</span></>}>
        <Said who="The Child Wrote">{words(r.wrote, r.family, opened.isOpen(r.key))}</Said>
        <Said who="The Buddy Answered, and the Child Flagged It" strong>{words(r.said, r.family, opened.isOpen(r.key))}</Said>
        {r.done?.reason ? <Said who="What Should Change">{r.done.reason}</Said> : null}
        {opened.isOpen(r.key) ? <Whose family={r.family} talk={r.talk} onHide={() => opened.close(r.key)} /> : null}
        <div className="flex flex-wrap gap-3">
          {r.done ? null : (
            <>
              <Button variant="secondary" onClick={() => ended(act((c, today) => judgeReply(c, r.key, REPLY_RIGHT, "", today)), "Recorded: The Reply Was Right.")}>The Reply Was Right</Button>
              <Button variant="secondary" onClick={() => setAsking({ what: "words", item: r })}>The Words Need Changing</Button>
            </>
          )}
          {opened.isOpen(r.key) ? null : <Button variant="ghost" leadingIcon={lock} onClick={() => setAsking({ what: "open", item: r })}>See the Conversation</Button>}
        </div>
      </Item>
    </li>
  );
  return (
    <>
      <Head title="Flagged Replies">Replies of the Buddy’s that a child or a parent said don’t look right. The words that need changing go to the academic reviewer. Nobody edits a child’s record.</Head>
      {view.childReadable ? null : <CantRead />}
      <DoneNote done={done} onUndone={setDone} />
      <Section title="To Judge" count={waiting.length} className="mt-0">
        {waiting.length ? <ul className="grid gap-5">{waiting.map(item)}</ul> : <Empty>No flagged reply is waiting.</Empty>}
      </Section>
      <Hidden />
      {judged.length ? <Section title="Judged" count={judged.length}><ul className="grid gap-5">{judged.map(item)}</ul></Section> : null}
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

function Hidden() {
  return <p className="mt-5 max-w-prose text-sm leading-relaxed text-content-muted">Where you see {HIDDEN}, Krama took out a name it knows. A child may still have written another one.</p>;
}

// ---------------------------------------------------------- disputed questions
export function DisputedQuestions() {
  const { view, act } = useControl();
  const [done, setDone] = useState<Done>(null);
  const [asking, setAsking] = useState<{ what: "back" | "open"; item: Dispute } | null>(null);
  const opened = useOpened();
  const waiting = view.disputes.filter((d) => !d.done);
  const settled = view.disputes.filter((d) => d.done);
  const close = () => setAsking(null);
  const ended = (entry: ReturnType<typeof act>, text: string) => setDone(entry ? { text, entry } : { text: "This was already settled, in another tab." });
  const item = (d: Dispute) => (
    <li key={d.key}>
      <Item id={d.key} label={`Disputed question, ${dayAndAge(d.on, view.today)}`} head={<>{d.done ? <Tag>{d.done.after}</Tag> : null}<span>Reported {dayAndAge(d.on, view.today)}</span><span>{d.skill}</span></>}>
        <Said who="The Question" strong>{d.question ? <Maths>{d.question.prompt}</Maths> : "This question is no longer in the course."}</Said>
        <div className="grid gap-5 sm:grid-cols-3">
          <Said who="The Child Says"><span className="font-semibold">{d.reason}</span></Said>
          <Said who="The Child’s Answer Then"><Maths>{d.given === null ? "None yet" : d.question ? answerText(d.question, d.given) : d.given}</Maths></Said>
          {d.question ? <Said who="Our Answer"><Maths>{answerText(d.question, d.question.answer)}</Maths></Said> : null}
        </div>
        {d.question ? <Said who="Our Working"><Maths>{d.question.working}</Maths></Said> : null}
        {d.alsoBy ? <p className="font-semibold">{d.alsoBy === 1 ? "One other child has" : `${d.alsoBy} other children have`} reported this question too.</p> : null}
        {d.done?.reason ? <Said who="What Is Wrong With It">{d.done.reason}</Said> : null}
        {opened.isOpen(d.key) ? <Whose family={d.family} onHide={() => opened.close(d.key)} /> : null}
        <div className="flex flex-wrap gap-3">
          {d.done ? null : (
            <>
              <Button variant="secondary" onClick={() => ended(act((c, today) => settleQuestion(c, d.key, QUESTION_RIGHT, "", today)), "Recorded: The Question Is Right.")}>The Question Is Right</Button>
              <Button variant="secondary" onClick={() => setAsking({ what: "back", item: d })}>Send It Back</Button>
            </>
          )}
          {opened.isOpen(d.key) ? null : <Button variant="ghost" leadingIcon={lock} onClick={() => setAsking({ what: "open", item: d })}>See Whose It Is</Button>}
        </div>
      </Item>
    </li>
  );
  return (
    <>
      <Head title="Disputed Questions">Questions a child said look wrong. A child’s mark never changes here: fixed rules mark every answer, and a question that is wrong is taken out for everyone.</Head>
      {view.childReadable ? null : <CantRead />}
      <DoneNote done={done} onUndone={setDone} />
      <Section title="To Settle" count={waiting.length} className="mt-0">
        {waiting.length ? <ul className="grid gap-5">{waiting.map(item)}</ul> : <Empty>No disputed question is waiting.</Empty>}
      </Section>
      {settled.length ? <Section title="Settled" count={settled.length}><ul className="grid gap-5">{settled.map(item)}</ul></Section> : null}
      {asking?.what === "open" ? <OpenDialog item={asking.item} shown="Name Shown" onOpened={opened.open} onClose={close} /> : null}
      {asking?.what === "back" ? (
        <ReasonDialog title="Send It Back" label="What Is Wrong With It?" action="Send It Back" onClose={close} onDone={(note) => {
          ended(act((c, today) => settleQuestion(c, asking.item.key, QUESTION_BACK, note, today)), "Recorded: the question goes back to the academic reviewer.");
          close();
        }}>
          <p>In the finished product no child is asked this question again until the reviewer has approved it, and the answers to it stop counting.</p>
          <p className="rounded-2xl bg-saffron-100 px-4 py-3 text-sm text-saffron-900">In this outline your decision is kept, and the child’s screens don’t change.</p>
        </ReasonDialog>
      ) : null}
    </>
  );
}
