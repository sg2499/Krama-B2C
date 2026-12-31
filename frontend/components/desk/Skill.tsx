"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Empty, Part, Tag, Wide } from "@/components/control/Look";
import { ReasonDialog } from "@/components/control/Reason";
import { Maths } from "@/components/path/Maths";
import { Button, ButtonLink } from "@/components/ui/Button";
import { STEPS, chapterAt, chapterPage, day, skillPage, stepName, worthTitle, type Asked, type SkillPage, type Words } from "@/lib/desk/chapter";
import { questions } from "@/lib/desk/courses";
import { cn } from "@/lib/utils";
import { OnlyReviewers, Waiting } from "./Asking";
import { Refused } from "./Parts";
import { usePage } from "./useChange";

export function Skill({ chapter, id }: { chapter: number; id: number }) {
  return <OnlyReviewers><Inside key={id} chapter={chapter} id={id} /></OnlyReviewers>;
}

type Deciding = { what: "take-back" | "bring-back"; q: Pick<Asked, "code" | "version"> };

function Inside({ chapter, id }: { chapter: number; id: number }) {
  const at = `${chapterAt(chapter)}/skills/${id}`;
  const { page, first, load, busy, refusal, setRefusal, change } = usePage<SkillPage>(at);
  const [deciding, setDeciding] = useState<Deciding | null>(null);
  const [changed, setChanged] = useState<{ code: string } | null>(null);
  /** The button that was pressed has gone, so its question takes the focus. */
  useEffect(() => {
    if (changed) document.getElementById(changed.code)?.focus({ preventScroll: true });
  }, [changed]);
  if (!page)
    return (
      <Wide title="Skill" lead="Its questions, as a child would get them." up={{ href: chapterPage(chapter), name: "The Chapter" }}>
        <Waiting refusal={first} load={load} />
      </Wide>
    );
  const { skill, chapter: of } = page;
  const live = page.questions.filter((q) => !q.repeatOf && !q.takenBack);
  const worth = live.filter((q) => q.worthALook.length).length;
  const again = page.questions.filter((q) => q.repeatOf && !q.takenBack);
  const out = page.questions.filter((q) => q.takenBack);
  const decide = (what: Deciding["what"]) => (q: Asked) => {
    setRefusal(null);
    setDeciding({ what, q });
  };
  const one = (q: Asked) => <Question key={q.code} q={q} isOpen={of.isOpen} onTake={decide("take-back")} onBring={decide("bring-back")} />;
  const outNow = (p: SkillPage, code: string) => !p.gone.some((q) => q.code === code) && !p.questions.some((q) => q.code === code && !q.takenBack);
  const send = async ({ what, q }: Deciding, why: string) => {
    const taking = what === "take-back";
    const where = `/api/control/courses/questions/${q.code}/${what}`;
    if (!(await change(where, taking ? { why } : { why, seen: q.version }, (p) => outNow(p, q.code) === taking))) return;
    setDeciding(null);
    setChanged({ code: q.code });
  };
  const refused = <Refused refusal={refusal} />;
  return (
    <>
      <Wide
        title={skill.title}
        lead={`Skill ${skill.number} of ${skill.of}. ${questions(live.length)}${worth ? `, ${worth} worth a second look` : ""}.`}
        up={{ href: chapterPage(chapter), name: `${of.number}. ${of.title}` }}
      >
        {page.questions.length || page.gone.length || page.sentBack.length ? null : <Empty className="pt-7">No question of this skill is loaded.</Empty>}
        {page.gone.length ? <Part title="Still Given, and No Longer Here" count={page.gone.length} line="They were signed off for this skill. The last file has them no more, or has them in another skill. Children go on getting them until the chapter is signed off again.">{page.gone.map(one)}</Part> : null}
        {STEPS.map(({ step, name }) => {
          const its = live.filter((q) => q.step === step);
          return its.length ? <Part key={step} title={name} count={its.length}>{its.map(one)}</Part> : null;
        })}
        {again.length ? <Part title="Asked Twice" count={again.length} line="Each says again what another one here says, so no child is ever given it.">
            <ul>{again.map((q) => <li key={q.code} id={q.code} tabIndex={-1} className="kc-q"><p className="kc-q-code">{q.code}</p><p className="kc-q-line">Asks the same as {q.repeatOf}.</p><p className="mt-1"><Maths>{q.stem}</Maths></p></li>)}</ul>
          </Part> : null}
        {out.length ? <Part title="Taken Back" count={out.length} line="No child is given them.">{out.map(one)}</Part> : null}
        {page.sentBack.length ? (
          <Part title="Taken Back, and Not in the Last File" count={page.sentBack.length} line="They can’t be brought back from here. Put them right in Curriculum Studio, then load a new file.">
            <ul>{page.sentBack.map((q) => <li key={q.code} id={q.code} tabIndex={-1} className="kc-q"><p className="kc-q-code">{q.code}</p><p>{day(q.at)}: {q.why}</p></li>)}</ul>
          </Part>
        ) : null}
        {page.questions.length ? (
          <Reading page={page} busy={busy && !deciding} refused={deciding ? null : refused} onRead={() => void change(`${at}/read`, { seen: page.mark }, (p) => p.isRead)} />
        ) : null}
      </Wide>
      {deciding?.what === "take-back" ? (
        <ReasonDialog title="Take This Question Back" label="What Is Wrong With It?" hint="Kept in Change History for good." action="Take It Back" busy={busy} refused={refused} onClose={() => setDeciding(null)} onDone={(why) => void send(deciding, why)}>
          <p className="kc-q-code">{deciding.q.code}</p>
          <p>From now on no child is given it{of.isOpen ? ", though the chapter stays open" : ""}. No new file brings it back. A person can.</p>
        </ReasonDialog>
      ) : null}
      {deciding?.what === "bring-back" ? (
        <ReasonDialog title="Bring This Question Back" label="Why Is It Right Now?" hint="Kept in Change History for good." action="Bring It Back" busy={busy} refused={refused} onClose={() => setDeciding(null)} onDone={(why) => void send(deciding, why)}>
          <p className="kc-q-code">{deciding.q.code}</p>
          <p>If it was signed off in the very words it has now, it counts again at once. In any other words it waits for the next sign-off.</p>
        </ReasonDialog>
      ) : null}
    </>
  );
}

/** At the foot, once everything has gone by: the tick, and the way to the next one. */
function Reading({ page, busy, refused, onRead }: { page: SkillPage; busy: boolean; refused: React.ReactNode; onRead: () => void }) {
  const { chapter, next } = page;
  const n = page.questions.filter((q) => !q.repeatOf).length;
  const way = useRef<HTMLParagraphElement>(null);
  const was = useRef(page.isRead);
  useEffect(() => {
    if (page.isRead && !was.current) way.current?.focus();
    was.current = page.isRead;
  }, [page.isRead]);
  return (
    <div className="kc-read-foot">
      {page.isRead ? (
        <p ref={way} tabIndex={-1} role="status" className="flex items-center gap-2.5 font-bold"><Check className="h-5 w-5 shrink-0" aria-hidden />Read by {page.readBy}, {day(page.readAt!)}</p>
      ) : (
        <p>{page.readAt ? `It was read on ${day(page.readAt)}, and something in it has changed since.` : `${questions(n)} on this page. Tick it once you have read every one.`}</p>
      )}
      <div className="kc-buttons">
        {!page.isRead ? <Button size="desk" loading={busy} onClick={onRead}>I Have Read {n === 1 ? "It" : `All ${n}`}</Button> : null}
        {page.isRead ? next ? <ButtonLink size="desk" href={skillPage(chapter.id, next.id)}>Read Skill {next.number} Next</ButtonLink> : <ButtonLink size="desk" href={chapterPage(chapter.id)}>Back to the Chapter</ButtonLink> : null}
      </div>
      {refused}
    </div>
  );
}

// ---------------------------------------------------------------- one question
const STATES = { new: "New Since the Sign-Off", changed: "Changed Since the Sign-Off", moved: "In Another Place Now", gone: "Not in the Last File" } as const;

function Question({ q, isOpen, onTake, onBring }: { q: Asked; isOpen: boolean; onTake: (q: Asked) => void; onBring: (q: Asked) => void }) {
  const moved = q.writtenFor && q.writtenFor !== q.step;
  return (
    <article id={q.code} tabIndex={-1} aria-label={q.code} className="kc-q">
      <div className="kc-q-head">
        <p className="kc-q-code">{q.code}</p>
        <span className="kc-q-tags empty:hidden">
          {q.worthALook.map((w) => <Tag key={w} tone="waiting">{worthTitle(w)}</Tag>)}
          {q.state ? <Tag>{STATES[q.state]}</Tag> : null}
        </span>
        {q.takenBack
          ? <Button size="desk" variant="secondary" onClick={() => onBring(q)}>Bring Back</Button>
          : <Button size="desk" variant="secondary" onClick={() => onTake(q)}>Take Back</Button>}
      </div>
      {q.takenBack ? <p className="kc-q-line"><strong className="font-bold">{q.takenBack.by ?? "Curriculum Studio"}, {day(q.takenBack.at)}:</strong> {q.takenBack.why}</p> : null}
      {moved ? <p className="kc-q-line">Written for {stepName(q.writtenFor!)}, and used here because this step needs it.</p> : null}
      {q.repeatOf ? <p className="kc-q-line">Asks the same as {q.repeatOf}.</p> : null}
      <Both words={q} />
      {q.stillGiven ? (
        <div className="kc-q-old">
          <p className="font-bold">{isOpen ? "Children still get it in these words, until the chapter is signed off again." : "It was signed off in these words."}</p>
          <Both words={q.stillGiven} />
        </div>
      ) : null}
    </article>
  );
}

/** What the child reads, and beside it what only we know. */
function Both({ words }: { words: Words }) {
  return (
    <div className="kc-q-both">
      <div>
        <p className="kc-q-stem"><Maths>{words.stem}</Maths></p>
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn by our server, and sent in the answer itself */}
        {words.picture ? <img src={words.picture} alt="The picture that belongs to this question" className="kc-q-picture" /> : null}
        {words.options.length ? (
          <ol className={cn("kc-q-options", words.options.every((o) => o.words.length <= 24) && "kc-q-short")}>
            {words.options.map((o) => (
              <li key={o.letter} className={cn(o.right && "kc-q-right")}>
                <span className="kc-soft">{o.letter}</span>
                <span className="min-w-0 flex-1"><Maths>{o.words}</Maths></span>
                {o.right ? <span className="kc-q-tick"><Check className="h-4 w-4" aria-hidden />Right</span> : null}
              </li>
            ))}
          </ol>
        ) : null}
        {words.told ? <p className="kc-soft kc-small mt-3">Beside the answer box: {words.told}</p> : null}
      </div>
      <dl>
        {words.options.length ? null : <Known name="Answer"><strong className="font-bold"><Maths>{words.answer}</Maths></strong>{words.unit ? ` ${words.unit}` : null}</Known>}
        {words.alsoRight.length ? <Known name="Also Right">{words.alsoRight.join(", ")}</Known> : null}
        <Known name="Hint">{words.hint ? <Maths>{words.hint}</Maths> : "It has none."}</Known>
        <Known name="Working">{words.working ? <Maths>{words.working}</Maths> : "It has none."}</Known>
      </dl>
    </div>
  );
}
function Known({ name, children }: { name: string; children: React.ReactNode }) {
  return <div><dt>{name}</dt><dd>{children}</dd></div>;
}
