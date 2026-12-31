"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, DoorOpen, FileUp, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Bar, Cell, Empty, Named, Part, Row, Table, Tag, Wide } from "@/components/control/Look";
import { chapterPage, rowOf } from "@/lib/desk/chapter";
import { formatMoment } from "@/lib/dates";
import { NOT_SO_FAR, type Answer, type Refusal } from "@/lib/desk/ask";
import { CHANGES, FILE_AT, WORTH_A_LOOK, count, numbersOf, packToSend, questions, stepsOf, type ChapterRow, type CoursesPage, type Load, type Report } from "@/lib/desk/courses";
import { isOwner } from "@/lib/desk/staff";
import { cn } from "@/lib/utils";
import { OnlyReviewers, useAnswer, Waiting } from "./Asking";
import { useDesk } from "./Desk";
import { Done, Refused, useSending } from "./Parts";

const HERE = "/api/control/courses";
export function Courses() {
  return <OnlyReviewers><CoursesInside /></OnlyReviewers>;
}

const LEAD = "From Curriculum Studio. A chapter is closed until signed off and opened.";
const HOW = "Choose the file the export wrote. It is read and reported first, and nothing changes until you load it.";

function CoursesInside() {
  const { me } = useDesk();
  const { answer, load: again } = useAnswer<CoursesPage>(HERE);
  const [page, setPage] = useState<CoursesPage | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const now = page ?? (answer?.ok ? answer.data : null);
  const file = useFile(now?.waiting ?? null, setPage, setDone);
  const notes = done ? <Done key={done}>{done}</Done> : null;
  if (!now)
    return (
      <Wide title="Courses" lead={LEAD}>
        <Waiting refusal={answer && !answer.ok ? answer.refusal : null} load={again} />
      </Wide>
    );
  const here = (
    <>
      {now.courses.length ? now.courses.map((c) => <CourseSection key={c.id} name={c.name} chapters={c.chapters} needed={now.needed} />) : (
        <Part title="Loaded Courses"><Empty>No course is loaded yet.{isOwner(me) ? ` ${HOW}` : ""}</Empty></Part>
      )}
      {now.last ? <LastLoad load={now.last} how={isOwner(me)} /> : null}
    </>
  );
  if (isOwner(me) && now.waiting)
    return (
      <WaitingFile file={now.waiting} at={file} notes={notes} below={here} signed={now.courses.flatMap((c) => c.chapters).filter((c) => c.signedOffAt).length} />
    );
  return (
    <Wide
      title="Courses"
      lead={LEAD}
      beside={isOwner(me) ? file.choose("gold", "Choose a Question File") : null}
      notes={notes || file.refusal ? <>{notes}<Refused refusal={file.refusal} /></> : null}
    >
      {here}
    </Wide>
  );
}

// ------------------------------------------------------------------- the file
/** Everything that can be done with a question file. It lives on the page, not
 *  in one part of it, so a file being read is not forgotten when the page is
 *  laid out another way. */
function useFile(waiting: Load | null, setNow: (p: CoursesPage) => void, setDone: (d: string | null) => void) {
  const { call } = useDesk();
  const { busy, refusal, setRefusal, send } = useSending();
  const [doing, setDoing] = useState<"read" | "dry-run" | "load" | "drop" | null>(null);
  const input = useRef<HTMLInputElement>(null);

  /** What the page shows is always asked for again, never worked out here. */
  const fresh = async (): Promise<CoursesPage | null> => {
    const answer = await call<CoursesPage>("GET", HERE);
    if (answer.ok) setNow(answer.data);
    return answer.ok ? answer.data : null;
  };
  /** One step. If no answer comes back, the server is asked what became of it, so
   *  nobody is left with "this may or may not have been done" if it can be known. */
  const step = async (what: NonNullable<typeof doing>, asked: () => Promise<Answer<unknown>>, came: (p: CoursesPage) => string | null) => {
    setDone(null);
    setDoing(what);
    await send(async () => {
      const answer = await asked();
      const lost = !answer.ok && answer.refusal.code === "NO_ANSWER";
      const page = await fresh();
      const said = page && (answer.ok || lost) ? came(page) : null;
      if (said) setDone(said);
      if (said || answer.ok) return { ok: true, data: undefined };
      return lost && page ? { ok: false, refusal: NOT_SO_FAR } : answer;
    });
    setDoing(null);
  };

  const read = async (file: File) => {
    let refused: Refusal | null = null;
    await step(
      "read",
      async () => {
        const ready = await packToSend(file);
        if (ready.ok) return call<Load>("POST", FILE_AT, ready.packed, "file");
        refused = { code: "NOT_SENT", message: ready.message };
        return { ok: false, refusal: refused };
      },
      (p) => (p.waiting && p.waiting.id !== waiting?.id ? "The file is read, and nothing has changed yet. Its report is below." : null),
    );
    if (refused) setRefusal(refused);
  };
  const choose = (variant: "gold" | "secondary", name: string) => (
    <>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label="Question File"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // So the same file can be chosen again.
          if (file) void read(file);
        }}
      />
      <Button variant={variant} size="desk" leadingIcon={<FileUp className="h-4 w-4" />} loading={doing === "read"} loadingLabel="Reading the File" disabled={busy} onClick={() => input.current?.click()}>
        {name}
      </Button>
    </>
  );
  return { call, step, doing, busy, refusal, choose };
}

function WaitingFile({ file, at, notes, below, signed }: { file: Load; at: ReturnType<typeof useFile>; notes: React.ReactNode; below: React.ReactNode; /** Chapters that are signed off. */ signed: number }) {
  const { call, step, doing, busy, refusal, choose } = at;
  const { report } = file;
  const ready = !report.stops.length && report.changes;
  const place = `${FILE_AT}/${file.id}`;
  return (
    <Wide
      title="A File Is Waiting"
      lead={<>{file.course}. Read by {file.readBy}, {formatMoment(file.readAt)}. The file’s name ends in <span className="font-mono">{file.file}</span>.</>}
      label="A File Is Waiting"
      notes={notes}
      below={below}
    >
      <ol aria-label="The Three Steps" className="kc-steps">
        {stepsOf(file).map(({ name, line, is }) => (
          <li key={name} aria-current={is === "next" ? "step" : undefined} className={cn("kc-step", is === "done" && "kc-step-done", is === "next" && "kc-step-next", is === "stopped" && "kc-step-stopped")}>
            {name}
            {line ? <>{" "}<span className="kc-step-line">{line}</span></> : null}
          </li>
        ))}
      </ol>
      <div className="kc-item-head">
        <Tag tone={report.stops.length ? "dark" : "waiting"}>{report.stops.length ? "Can’t Be Loaded" : !report.changes ? "Nothing New" : file.state === "tried" ? "Ready to Load" : "Not Loaded Yet"}</Tag>
        <span>Nothing has changed yet</span>
      </div>
      {report.stops.length ? (
        <div className="mt-5 rounded-2xl border border-coral-200 bg-coral-50 px-4 py-3 leading-normal text-coral-800">
          <p className="font-bold">This file can’t be loaded, so nothing here has changed. Correct this in Curriculum Studio, then run the export again.</p>
          <ul className="mt-1.5 list-disc pl-5 [overflow-wrap:anywhere]">{report.stops.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
      ) : <Figures report={report} />}
      <p className="mt-5 leading-normal">
        {report.stops.length
          ? "Put it away, or choose another file."
          : !report.changes
            ? "Everything in this file is here already. There is nothing to load."
            : file.state === "tried"
              ? "The dry run did everything and then undid it, and all of it fitted. Loading does the same and keeps it: all of it or none of it."
              : "First a dry run: everything is done, checked, and undone again. Then you can load it."}
      </p>
      {ready && signed ? <p className="mt-2 leading-normal">{signed === 1 ? "One chapter is" : `${count(signed)} chapters are`} signed off. Children go on with what was signed off there, until somebody signs it off again. Only what is taken back goes at once.</p> : null}
      <div className="kc-actions mt-5">
        {ready && file.state === "read" ? (
          <Button size="desk" loading={doing === "dry-run"} loadingLabel="Trying It" disabled={busy} onClick={() => void step("dry-run", () => call("POST", `${place}/dry-run`, undefined, "file"), (p) => (p.waiting?.id === file.id && p.waiting.state === "tried" ? "The dry run went well. Nothing was changed." : null))}>Dry Run</Button>
        ) : null}
        {ready && file.state === "tried" ? (
          <Button size="desk" loading={doing === "load"} loadingLabel="Loading" disabled={busy} onClick={() => void step("load", () => call("POST", `${place}/load`, undefined, "file"), (p) => (p.last?.id === file.id ? `${file.course} is loaded: ${questions(report.usable)} in use. No child gets a new one before its chapter is signed off and open.` : null))}>Load {questions(report.usable).replace("q", "Q")}</Button>
        ) : null}
        {choose("secondary", "Choose Another File")}
        <Button size="desk" variant="ghost" loading={doing === "drop"} disabled={busy} onClick={() => void step("drop", () => call("POST", `${place}/drop`), (p) => (p.waiting?.id === file.id ? null : "The file is put away. Nothing was changed."))}>Put It Away</Button>
      </div>
      <Refused refusal={refusal} className="mt-4" />
      {report.stops.length ? null : <Findings load={file} />}
    </Wide>
  );
}

// ----------------------------------------------------------------- the report
function Figures({ report }: { report: Report }) {
  return (
    <dl className="kc-figures">
      {numbersOf(report).map(({ name, value }) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{count(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

function Findings({ load }: { load: Load }) {
  const { report } = load;
  const some = (lists: typeof CHANGES) => lists.filter((l) => report.lists[l.name]);
  return (
    <>
      <EnoughTable report={report} />
      <Lists title="What This File Does" load={load} lists={some(CHANGES)} />
      <Lists title="Worth Correcting in Curriculum Studio" load={load} lists={some(WORTH_A_LOOK)} />
    </>
  );
}

/** Two open questions, so four numbers. The academic reviewer's answers pick one. */
function EnoughTable({ report }: { report: Report }) {
  const { enough, skills } = report;
  const rows = [
    { name: "Each question stays in the step it was written for", unlike: enough.asWritten, alike: enough.asWrittenAndAlike },
    { name: "Questions may move to a step that needs them", unlike: enough.moved, alike: enough.movedAndAlike },
  ];
  const [unlike, alike] = ["No two checks alike", "Checks may be alike"];
  const title = `Skills With Enough Questions, of ${count(skills)}`;
  return (
    <div className="mt-8">
      <h3 className="kc-h2">{title}</h3>
      <div className="kc-named-numbers">
        <Table label={title} heads={["", { name: unlike, end: true }, { name: alike, end: true }]}>
          {rows.map((r) => (
            <Row key={r.name}>
              <Named className="kc-long">{r.name}</Named>
              <Cell end label={unlike}><span className="font-bold tabular-nums">{r.unlike}</span></Cell>
              <Cell end label={alike}><span className="font-bold tabular-nums">{r.alike}</span></Cell>
            </Row>
          ))}
        </Table>
      </div>
      <p className="kc-soft kc-small mt-2">Alike means the same question with new numbers. It is never the same question twice.</p>
    </div>
  );
}

function Lists({ title, load, lists }: { title: string; load: Load; lists: typeof CHANGES }) {
  if (!lists.length) return null;
  return (
    <div className="mt-8">
      <h3 className="kc-h2">{title}</h3>
      <ul className="mt-3">
        {lists.map((l) => <OneList key={l.name} load={load} list={l} />)}
      </ul>
    </div>
  );
}

const AT_A_TIME = 40;
function OneList({ load, list }: { load: Load; list: (typeof CHANGES)[number] }) {
  const { call } = useDesk();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(AT_A_TIME);
  const [answer, setAnswer] = useState<Answer<[string, string][]> | null>(null);
  const ask = async () => {
    setAnswer(null);
    setAnswer(await call<[string, string][]>("GET", `${FILE_AT}/${load.id}/lists/${encodeURIComponent(list.name)}`));
  };
  const rows = answer?.ok ? answer.data : [];
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setOpen(!open);
          if (!open && !answer?.ok) void ask();
        }}
        className="kc-open"
      >
        <span>
          <span className="block font-bold">{list.title}</span>
          <span className="kc-soft kc-small block">{list.line}</span>
        </span>
        <span className="font-bold tabular-nums">{count(load.report.lists[list.name] ?? 0)}</span>
        <ChevronDown className={cn("h-5 w-5 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      <div id={id} hidden={!open} className="pb-4">
        {answer?.ok ? (
          <>
            <ul className="grid gap-2 rounded-xl bg-[#f7f5fd] px-4 py-3 text-sm leading-relaxed">
              {rows.slice(0, shown).map(([code, said]) => (
                <li key={code} className="[overflow-wrap:anywhere]"><span className="font-mono text-content-muted">{code}</span> <span>{said}</span></li>
              ))}
            </ul>
            {rows.length > shown ? <Button className="mt-3" size="desk" variant="tinted" onClick={() => setShown(shown + 200)}>Show More, {count(rows.length - shown)} Left</Button> : null}
          </>
        ) : (
          <Waiting refusal={answer ? answer.refusal : null} load={() => void ask()} />
        )}
      </div>
    </li>
  );
}

// ------------------------------------------------------------ what is here now
const sum = (of: number[]) => of.reduce((a, b) => a + b, 0);

/** Every chapter, with what each column comes to at its head. The strict number,
 *  with no question moved, stands beside the other one: which of the two counts
 *  is the academic reviewer's to say. */
function CourseSection({ name, chapters, needed }: { name: string; chapters: ChapterRow[]; needed: number }) {
  const [enough, still, used] = ["Skills with enough questions", "Without moving a question", "Questions in use"];
  const skills = count(sum(chapters.map((c) => c.skills)));
  return (
    <section aria-label={name} className="kc-course">
      <h2 className="kc-h2 kc-course-name">{name}</h2>
      <div className="kc-chapters">
        <Table label={name} heads={[
          { name: "Chapter", unseen: true },
          { name: "Skills With Enough Questions", total: count(sum(chapters.map((c) => c.enough))), of: skills },
          { name: "Without Moving a Question", total: count(sum(chapters.map((c) => c.enoughAsWritten))), of: skills },
          { name: "Questions in Use", total: count(sum(chapters.map((c) => c.questions))) },
          { name: "Chapters Open", total: count(chapters.filter((c) => c.isOpen).length), of: count(chapters.length) },
        ]}>
          {chapters.map((c) => (
            <Row key={c.code}>
              <Named className="kc-chapter"><span className="kc-chapter-number">{c.number}.</span>{" "}<Link href={chapterPage(c.id)} className="kc-name-link">{c.title}</Link></Named>
              <Cell label={enough} className="kc-measured">
                <span className="kc-enough">
                  <span className="tabular-nums"><strong className="font-bold">{c.enough}</strong> of {c.skills}</span>
                  <Bar done={c.enough} of={c.skills} />
                </span>
              </Cell>
              <Cell label={still}><span className="tabular-nums">{c.enoughAsWritten}</span></Cell>
              <Cell label={used}><span className="tabular-nums">{count(c.questions)}</span>{c.takenBack ? <>{" "}<span className="kc-soft kc-small block">{count(c.takenBack)} taken back</span></> : null}</Cell>
              <Cell className="kc-now-closed"><Stands chapter={c} /></Cell>
            </Row>
          ))}
        </Table>
      </div>
      <p className="kc-foot-note">A skill has enough when a child can go the whole way with {needed} different questions: every step once, and two more for a fresh check, with no two checks alike. Questions are written and approved in Curriculum Studio, and loading them shows nothing to a child.</p>
    </section>
  );
}

function Stands({ chapter }: { chapter: ChapterRow }) {
  const { state, line } = rowOf(chapter);
  const Icon = chapter.isOpen ? DoorOpen : LockKeyhole;
  return (
    <>
      <span className={cn("kc-closed", chapter.isOpen && "kc-is-open")}><Icon className="h-4 w-4" aria-hidden />{state}</span>
      {line ? <>{" "}<span className="kc-soft kc-small block">{line}</span></> : null}
    </>
  );
}

function LastLoad({ load, how }: { load: Load; how: boolean }) {
  return (
    <Part title="The Last Load" line={<><strong className="font-bold text-content">{load.course}</strong>. Loaded by {load.loadedBy}, {formatMoment(load.loadedAt!)}. The file’s name ended in <span className="font-mono">{load.file}</span>.</>}>
      <Figures report={load.report} />
      <Findings load={load} />
      {how ? <p className="kc-soft mt-7 leading-normal"><strong className="font-bold text-content">To load another file:</strong> choose the one the export wrote. It is read and reported first, and nothing changes until you load it.</p> : null}
    </Part>
  );
}
