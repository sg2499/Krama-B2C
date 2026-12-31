"use client";

import { useState } from "react";
import Link from "next/link";
import { Bar, Cell, Fact, Facts, Named, Row, Table, Wide } from "@/components/control/Look";
import { Buttons, ReasonDialog } from "@/components/control/Reason";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { COURSES, beforeSigning, canOpen, canSignOff, chapterAt, day, factsOf, skillPage, standing, unreadIn, type ChapterPage, type Fact as Said, type SkillRow } from "@/lib/desk/chapter";
import { count } from "@/lib/desk/courses";
import { isOwner } from "@/lib/desk/staff";
import { OnlyReviewers, Waiting } from "./Asking";
import { useDesk } from "./Desk";
import { Done, Refused } from "./Parts";
import { usePage } from "./useChange";

export function Chapter({ id }: { id: number }) {
  return <OnlyReviewers><Inside key={id} id={id} /></OnlyReviewers>;
}

const UP = { href: COURSES, name: "Courses" };
const KEPT = "Kept in Change History for good.";

function Inside({ id }: { id: number }) {
  const { me } = useDesk();
  const { page, first, load, busy, refusal, setRefusal, change } = usePage<ChapterPage>(chapterAt(id));
  const [asking, setAsking] = useState<"sign" | "open" | "close" | null>(null);
  const [done, setDone] = useState<string | null>(null);
  if (!page)
    return (
      <Wide title="Chapter" lead="What is in it, and whether children have it." up={UP}>
        <Waiting refusal={first} load={load} />
      </Wide>
    );
  const name = `${page.number}. ${page.title}`;
  const facts = factsOf(page, { open: isOwner(me) });
  const ask = (what: typeof asking) => {
    setRefusal(null);
    setDone(null);
    setAsking(what);
  };
  const make = async (what: string, sent: unknown, came: (p: ChapterPage) => boolean, said: string) => {
    if (!(await change(`${chapterAt(id)}/${what}`, sent, came))) return;
    setAsking(null);
    setDone(said);
  };
  const refused = <Refused refusal={refusal} />;
  return (
    <>
      <Wide
        title={name}
        lead={`${page.course}. ${standing(page.openedAt !== null, page.signedOff?.at ?? null) === "Open" ? "Open to children." : page.signedOff ? "Signed off, and closed to children." : "Closed to children until it is signed off and opened."}`}
        up={UP}
        notes={done ? <Done key={done}>{done}</Done> : null}
      >
        <Facts>
          <One fact={facts.approved} />
          <One fact={facts.read} />
          <One fact={facts.signed} action={canSignOff(page) ? <Button size="desk" onClick={() => ask("sign")}>{page.signedOff ? "Sign Off Again" : "Sign Off"}</Button> : null} />
          <One fact={facts.enough} />
          <One
            fact={facts.open}
            action={
              !isOwner(me) ? null : page.openedAt ? <Button size="desk" variant="secondary" onClick={() => ask("close")}>Close the Chapter</Button>
                : canOpen(page) ? <Button size="desk" variant="secondary" onClick={() => ask("open")}>Open the Chapter</Button> : null
            }
          />
        </Facts>
        <Skills page={page} />
      </Wide>
      {asking === "sign" ? (
        <Modal open onClose={() => setAsking(null)} title={`Sign Off ${name}`} look="home">
          <form
            className="mt-1.5 grid gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              void make("sign-off", { seen: page.mark }, (p) => p.signedOff?.isThis === true, "Signed off. Change History has it, with your name.");
            }}
          >
            <div className="grid gap-3 leading-relaxed">{beforeSigning(page).map((line) => <p key={line}>{line}</p>)}</div>
            {refused}
            <Buttons action="Sign Off" busy={busy} onClose={() => setAsking(null)} />
          </form>
        </Modal>
      ) : null}
      {asking === "open" && page.signedOff ? (
        <ReasonDialog title={`Open ${name}`} label="Why Now?" hint={KEPT} action="Open the Chapter" busy={busy} refused={refused} onClose={() => setAsking(null)} onDone={(why) => void make("open", { seen: page.signedOff!.id, why }, (p) => p.openedAt !== null, "The chapter is open.")}>
          <p>It comes into every child’s course at once, with the questions that were signed off.</p>
        </ReasonDialog>
      ) : null}
      {asking === "close" ? (
        <ReasonDialog title={`Close ${name}`} label="Why Is It Closed?" hint={KEPT} action="Close the Chapter" busy={busy} refused={refused} onClose={() => setAsking(null)} onDone={(why) => void make("close", { why }, (p) => p.openedAt === null, "The chapter is closed.")}>
          <p>No child is given a question of it from now on. The sign-off stays, so it can be opened again.</p>
        </ReasonDialog>
      ) : null}
    </>
  );
}

function One({ fact, action }: { fact: Said; action?: React.ReactNode }) {
  return (
    <Fact name={fact.name} strong action={action ?? undefined}>
      {fact.line}{fact.more ? <>{" "}<span className="kc-soft">{fact.more}</span></> : null}
    </Fact>
  );
}

// ------------------------------------------------------------------ its skills
const total = (skills: SkillRow[], of: (s: SkillRow) => number) => count(skills.reduce((n, s) => n + of(s), 0));

function Skills({ page }: { page: ChapterPage }) {
  const { skills } = page;
  const of = count(skills.length);
  const short = new Set(page.short);
  const has = (s: SkillRow) => (page.signedOff ? !short.has(s.id) : s.enough);
  const enough = skills.filter(has).length;
  return (
    <section aria-label="Skills" className="kc-course kc-course-below">
      <h2 className="kc-h2 kc-course-name">Skills</h2>
      <div className="kc-chapters">
        <Table label="Skills" heads={[
          { name: "Skill", unseen: true },
          { name: "Questions", total: total(skills, (s) => s.questions) },
          { name: "Worth a Second Look", total: total(skills, (s) => s.worthALook) },
          { name: "With Enough Questions", total: count(enough), of },
          { name: "Read", total: count(skills.length - unreadIn(page)), of },
        ]}>
          {skills.map((s) => (
            <Row key={s.id}>
              <Named className="kc-chapter"><span className="kc-chapter-number">{s.number}.</span>{" "}<Link href={skillPage(page.id, s.id)} className="kc-name-link">{s.title}</Link></Named>
              <Cell label="Questions"><span className="tabular-nums">{count(s.questions)}</span>{s.takenBack ? <>{" "}<span className="kc-soft kc-small block">{count(s.takenBack)} taken back</span></> : null}</Cell>
              <Cell label="Worth a second look"><span className="tabular-nums">{count(s.worthALook)}</span></Cell>
              <Cell label="Enough questions">{has(s) ? "Enough" : <strong className="font-bold">Too few</strong>}</Cell>
              <Cell label="Read">{s.isRead ? <>{s.readBy}, {day(s.readAt!)}</> : s.questions + s.repeats + s.takenBack === 0 ? <span className="kc-soft">Nothing to read</span> : <span className="kc-soft">{s.readAt ? "Changed since it was read" : "Not read yet"}</span>}</Cell>
            </Row>
          ))}
        </Table>
      </div>
      <p className="kc-foot-note">A skill has enough when a child can go the whole way with {page.needed} different questions: every step once, and two more for a fresh check, with no two checks alike. If a skill runs short because a question was taken back, load the file again: the others are then shared out over the steps anew.</p>
    </section>
  );
}
