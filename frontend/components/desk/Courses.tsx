"use client";

import { useId, useRef, useState } from "react";
import { ChevronDown, FileUp } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Empty, Head, panel, Section, Tag } from "@/components/control/Look";
import { formatMoment } from "@/lib/dates";
import type { Answer, Refusal } from "@/lib/desk/ask";
import { CHANGES, FILE_AT, WORTH_A_LOOK, count, numbersOf, packToSend, questions, type ChapterRow, type CoursesPage, type Load, type Report } from "@/lib/desk/courses";
import { isOwner, rolesSaid, seesCourses } from "@/lib/desk/staff";
import { cn } from "@/lib/utils";
import { useAnswer, Waiting } from "./Asking";
import { useDesk } from "./Desk";
import { Done, Refused, useSending } from "./Parts";

const HERE = "/api/control/courses";
/** Its answer was lost, and the server says it hasn't happened. It may be at it still. */
const NOT_SO_FAR: Refusal = { code: "NO_ANSWER", message: "No answer came back, and the server hasn’t done it so far. Wait a minute, then reload this page before you try again." };

export function Courses() {
  const { me } = useDesk();
  if (seesCourses(me)) return <CoursesInside />;
  return <Head title="Only for an Owner or an Academic Reviewer">Your role is {rolesSaid(me.roles)}. Ask an Owner if you need something on this page.</Head>;
}

function CoursesInside() {
  const { me } = useDesk();
  const { answer, load: again } = useAnswer<CoursesPage>(HERE);
  const [page, setPage] = useState<CoursesPage | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const now = page ?? (answer?.ok ? answer.data : null);
  return (
    <>
      <Head title="Courses">Questions are written and approved in Curriculum Studio, and loaded here. Loading shows nothing to a child: a chapter stays closed until it is signed off and opened.</Head>
      {done ? <Done key={done}>{done}</Done> : null}
      {now ? (
        <>
          {isOwner(me) ? <FileSection now={now} setNow={setPage} setDone={setDone} /> : null}
          {now.courses.length ? now.courses.map((c) => <CourseSection key={c.id} name={c.name} chapters={c.chapters} needed={now.needed} />) : (
            <Section title="Loaded Courses"><Empty>No course is loaded yet.</Empty></Section>
          )}
          {now.last ? <LastLoad load={now.last} /> : null}
        </>
      ) : (
        <Waiting refusal={answer && !answer.ok ? answer.refusal : null} load={again} />
      )}
    </>
  );
}

// ------------------------------------------------------------------- the file
function FileSection({ now, setNow, setDone }: { now: CoursesPage; setNow: (p: CoursesPage) => void; setDone: (d: string | null) => void }) {
  const { call } = useDesk();
  const { busy, refusal, setRefusal, send } = useSending();
  const [doing, setDoing] = useState<"read" | "dry-run" | "load" | "drop" | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const { waiting } = now;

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
  const at = `${FILE_AT}/${waiting?.id}`;
  const choose = (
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
      <Button variant={waiting ? "secondary" : "primary"} size="lg" leadingIcon={<FileUp className="h-4 w-4" />} loading={doing === "read"} loadingLabel="Reading the File" disabled={busy} onClick={() => input.current?.click()}>
        {waiting ? "Choose Another File" : "Choose the File"}
      </Button>
    </>
  );
  if (!waiting) {
    return (
      <Section title="Load a Question File" className="mt-0">
        <p className="mb-4 max-w-prose leading-relaxed text-content-muted">Choose the file the export wrote. It is read and reported first, and nothing changes until you load it.</p>
        {choose}
        <Refused refusal={refusal} className="mt-4" />
      </Section>
    );
  }
  const { report } = waiting;
  const ready = !report.stops.length && report.changes;
  return (
    <Section title="A File Is Waiting" className="mt-0">
      <div className={cn(panel, "px-5 py-5 sm:px-6")}>
        <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-2">
          <div className="min-w-0">
            <h3 className="font-semibold">{waiting.course}</h3>
            <p className="text-sm text-content-muted">Read by {waiting.readBy}, {formatMoment(waiting.readAt)}. The file’s name ends in <span className="font-mono">{waiting.file}</span>.</p>
          </div>
          <Tag tone={report.stops.length ? "dark" : "waiting"}>{report.stops.length ? "Can’t Be Loaded" : !report.changes ? "Nothing New" : waiting.state === "tried" ? "Ready to Load" : "Not Loaded Yet"}</Tag>
        </div>
        {report.stops.length ? (
          <div className="mt-4 rounded-2xl border border-coral-200 bg-coral-50 px-4 py-3 leading-relaxed text-coral-800">
            <p className="font-semibold">This file can’t be loaded, so nothing here has changed. Correct this in Curriculum Studio, then run the export again.</p>
            <ul className="mt-1.5 list-disc pl-5 [overflow-wrap:anywhere]">{report.stops.map((s) => <li key={s}>{s}</li>)}</ul>
          </div>
        ) : (
          <ReportBody load={waiting} />
        )}
        <div className="mt-6 border-t border-ink-200 pt-5">
          <p className="mb-4 max-w-prose leading-relaxed">
            {report.stops.length
              ? "Put it away, or choose another file."
              : !report.changes
                ? "Everything in this file is here already. There is nothing to load."
                : waiting.state === "tried"
                  ? "The dry run did everything and then undid it, and all of it fitted. Loading does the same and keeps it: all of it or none of it."
                  : "First a dry run: everything is done, checked, and undone again. Then you can load it."}
          </p>
          <div className="flex flex-wrap gap-3">
            {ready && waiting.state === "read" ? (
              <Button size="lg" loading={doing === "dry-run"} loadingLabel="Trying It" disabled={busy} onClick={() => void step("dry-run", () => call("POST", `${at}/dry-run`, undefined, "file"), (p) => (p.waiting?.id === waiting.id && p.waiting.state === "tried" ? "The dry run went well. Nothing was changed." : null))}>Dry Run</Button>
            ) : null}
            {ready && waiting.state === "tried" ? (
              <Button size="lg" loading={doing === "load"} loadingLabel="Loading" disabled={busy} onClick={() => void step("load", () => call("POST", `${at}/load`, undefined, "file"), (p) => (p.last?.id === waiting.id ? `${waiting.course} is loaded: ${questions(report.usable)} in use. No child sees them yet.` : null))}>Load {questions(report.usable).replace("q", "Q")}</Button>
            ) : null}
            {choose}
            <Button size="lg" variant="ghost" loading={doing === "drop"} disabled={busy} onClick={() => void step("drop", () => call("POST", `${at}/drop`), (p) => (p.waiting?.id === waiting.id ? null : "The file is put away. Nothing was changed."))}>Put It Away</Button>
          </div>
          <Refused refusal={refusal} className="mt-4" />
        </div>
      </div>
    </Section>
  );
}

// ----------------------------------------------------------------- the report
function ReportBody({ load }: { load: Load }) {
  const { report } = load;
  const some = (lists: typeof CHANGES) => lists.filter((l) => report.lists[l.name]);
  return (
    <>
      <dl className="mt-5 grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-4">
        {numbersOf(report).map(({ name, value }) => (
          <div key={name}>
            <dt className="text-sm text-content-muted">{name}</dt>
            <dd className="font-display text-2xl font-semibold tabular-nums">{count(value)}</dd>
          </div>
        ))}
      </dl>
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
  return (
    <div className="mt-6">
      <table className="w-full border-collapse text-left leading-snug">
        <caption className="mb-2 text-left font-semibold">Skills With Enough Questions, of {count(skills)}</caption>
        <thead className="text-sm text-content-muted">
          <tr className="border-b border-ink-200 align-bottom">
            <td />
            <th scope="col" className="w-[24%] py-2 pl-3 text-right font-normal">No two checks alike</th>
            <th scope="col" className="w-[24%] py-2 pl-3 text-right font-normal">Checks may be alike</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className="border-b border-ink-200 last:border-b-0">
              <th scope="row" className="py-2.5 font-normal">{r.name}</th>
              <td className="py-2.5 pl-3 text-right font-semibold tabular-nums">{r.unlike}</td>
              <td className="py-2.5 pl-3 text-right font-semibold tabular-nums">{r.alike}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 max-w-prose text-sm leading-relaxed text-content-muted">Alike means the same question with new numbers. It is never the same question twice.</p>
    </div>
  );
}

function Lists({ title, load, lists }: { title: string; load: Load; lists: typeof CHANGES }) {
  if (!lists.length) return null;
  return (
    <div className="mt-6">
      <h4 className="font-semibold">{title}</h4>
      <ul className="mt-2 border-t border-ink-200">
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
    <li className="border-b border-ink-200">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setOpen(!open);
          if (!open && !answer?.ok) void ask();
        }}
        className="flex min-h-14 w-full items-center gap-3 py-2.5 text-left leading-snug"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{list.title}</span>
          <span className="block text-sm text-content-muted">{list.line}</span>
        </span>
        <span className="shrink-0 font-semibold tabular-nums">{count(load.report.lists[list.name] ?? 0)}</span>
        <ChevronDown className={cn("h-5 w-5 shrink-0 text-content-faint transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      <div id={id} hidden={!open} className="pb-4">
        {answer?.ok ? (
          <>
            <ul className="grid gap-2 rounded-xl bg-ink-50 px-4 py-3 text-sm leading-relaxed">
              {rows.slice(0, shown).map(([code, said]) => (
                <li key={code} className="[overflow-wrap:anywhere]"><span className="font-mono text-content-muted">{code}</span> <span>{said}</span></li>
              ))}
            </ul>
            {rows.length > shown ? <Button className="mt-3" size="md" variant="tinted" onClick={() => setShown(shown + 200)}>Show More, {count(rows.length - shown)} Left</Button> : null}
          </>
        ) : (
          <Waiting refusal={answer ? answer.refusal : null} load={() => void ask()} />
        )}
      </div>
    </li>
  );
}

// ------------------------------------------------------------ what is here now
function CourseSection({ name, chapters, needed }: { name: string; chapters: ChapterRow[]; needed: number }) {
  return (
    <Section title={name}>
      <p className="mb-4 max-w-prose leading-relaxed text-content-muted">Every chapter is closed. A skill has enough when a child can go the whole way with {needed} different questions: every step once, and two more for a fresh check, with no two checks alike.</p>
      <ul className={cn(panel, "overflow-hidden")}>
        {chapters.map((c) => (
          <li key={c.code} className="grid gap-x-5 gap-y-1 border-b border-ink-200 px-5 py-4 leading-relaxed last:border-b-0 sm:grid-cols-[1fr_15rem]">
            <div className="min-w-0">
              <h3 className="font-semibold [overflow-wrap:anywhere]">{c.number}. {c.title}</h3>
              <p className="text-content-muted">{questions(c.questions)} in use{c.takenBack ? `, ${count(c.takenBack)} of them taken back` : ""}</p>
            </div>
            <div className="text-sm sm:pt-0.5">
              <p><strong className="font-semibold tabular-nums">{c.enough} of {c.skills}</strong> skills have enough</p>
              <p className="text-content-muted">{c.enoughAsWritten} without moving a question</p>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function LastLoad({ load }: { load: Load }) {
  return (
    <Section title="The Last Load">
      <div className={cn(panel, "px-5 py-5 sm:px-6")}>
        <h3 className="font-semibold">{load.course}</h3>
        <p className="text-sm text-content-muted">Loaded by {load.loadedBy}, {formatMoment(load.loadedAt!)}. The file’s name ended in <span className="font-mono">{load.file}</span>.</p>
        <ReportBody load={load} />
      </div>
    </Section>
  );
}
