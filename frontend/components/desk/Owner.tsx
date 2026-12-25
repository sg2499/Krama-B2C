"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Empty, Head, panel, Tag } from "@/components/control/Look";
import { formatDay, formatMoment } from "@/lib/dates";
import type { Answer, Refusal } from "@/lib/desk/ask";
import { isOwner, rolesSaid, type Broken, type Line, type Person } from "@/lib/desk/staff";
import { cn } from "@/lib/utils";
import { useDesk } from "./Desk";
import { Refused } from "./Parts";

/** Asks once when the page opens. Pressing Try Again asks once more. */
function useAnswer<T>(path: string) {
  const { call } = useDesk();
  const [answer, setAnswer] = useState<Answer<T> | null>(null);
  const load = useCallback(async () => {
    setAnswer(null);
    setAnswer(await call<T>("GET", path));
  }, [call, path]);
  useEffect(() => {
    let left = false;
    void call<T>("GET", path).then((a) => {
      if (!left) setAnswer(a);
    });
    return () => {
      left = true;
    };
    // Once for each page. `call` is made new when somebody signs in again, and
    // that is no reason to ask for the same list twice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  return { answer, load };
}

function Waiting({ refusal, load }: { refusal: Refusal | null; load: () => void }) {
  if (!refusal) return <p role="status" className="text-content-muted">Asking the server</p>;
  return (
    <div className="grid justify-items-start gap-4">
      <Refused refusal={refusal} />
      {refusal.code === "NOT_YOURS" ? null : <Button variant="secondary" onClick={load}>Try Again</Button>}
    </div>
  );
}

/** The server refuses anyone else anyway. This only says so before it is asked. */
function OwnersOnly({ children }: { children: React.ReactNode }) {
  const { me } = useDesk();
  if (isOwner(me)) return children;
  return <Head title="Only for an Owner">Your role is {rolesSaid(me.roles)}. An Owner looks after this page. Ask one if you need something on it.</Head>;
}

const STATES: Record<Person["state"], string> = { ready: "Ready", "not set up": "Has a Start Code to Use", off: "Switched Off" };

export function People() {
  return <OwnersOnly><PeopleList /></OwnersOnly>;
}
function PeopleList() {
  const { me } = useDesk();
  const { answer, load } = useAnswer<Person[]>("/api/control/people");
  return (
    <>
      <Head title="People at Krama">Everyone who can sign in to Krama Control. People are added, changed and switched off on the server, never from this page, so an open screen can’t let anybody in.</Head>
      {answer?.ok ? (
        <ul className={cn(panel, "overflow-hidden")}>
          {answer.data.map((p) => (
            <li key={p.id} className="flex flex-wrap items-start justify-between gap-x-5 gap-y-2 border-b border-ink-200 px-5 py-4 leading-relaxed last:border-b-0">
              <div className="min-w-0">
                <p className="font-semibold [overflow-wrap:anywhere]">{p.name}{p.signInName === me.signInName ? " (you)" : ""}</p>
                <p className="text-content-muted [overflow-wrap:anywhere]">Signs in as {p.signInName}</p>
                <p>{rolesSaid(p.roles)}</p>
              </div>
              <div className="text-sm text-content-muted sm:text-right">
                <Tag tone={p.state === "off" ? "dark" : p.state === "ready" ? "plain" : "waiting"}>{STATES[p.state]}</Tag>
                <p className="mt-1.5">{p.lastSignedInAt ? `Last signed in ${formatMoment(p.lastSignedInAt)}` : "Never signed in"}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Waiting refusal={answer ? answer.refusal : null} load={load} />
      )}
    </>
  );
}

type Page = { lines: Line[]; more: boolean };
export function ChangeHistory() {
  return <OwnersOnly><HistoryLines /></OwnersOnly>;
}
function HistoryLines() {
  const { call } = useDesk();
  const { answer, load } = useAnswer<Page>("/api/control/history");
  const [older, setOlder] = useState<Page | null>(null);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const lines = answer?.ok ? [...answer.data.lines, ...(older?.lines ?? [])] : [];
  const more = answer?.ok ? (older ?? answer.data).more : false;
  return (
    <>
      <Head title="Change History">Every change made to Krama Control, newest first. Nothing on these pages, and nothing the server does, changes a line or takes one out.</Head>
      {answer?.ok ? (
        <>
          {lines.length ? (
            <ol className={cn(panel, "overflow-hidden")}>
              {lines.map((e) => (
                <li key={e.id} className="grid gap-x-5 gap-y-1 border-b border-ink-200 px-5 py-4 leading-relaxed last:border-b-0 sm:grid-cols-[11rem_1fr]">
                  <div className="text-sm text-content-muted sm:pt-0.5">
                    <p>{formatMoment(e.at)}</p>
                    <p className="[overflow-wrap:anywhere]">{e.who}{e.roles ? `, ${e.roles}` : ""}</p>
                  </div>
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <p className="font-semibold">{e.what}</p>
                    <p>{e.about}</p>
                    {e.before || e.after ? (
                      <p className="flex flex-wrap items-center gap-x-2">
                        {e.before ? <><span className="sr-only">From </span><span className="text-content-muted">{e.before}</span></> : null}
                        {e.before && e.after ? <ArrowRight className="h-4 w-4 shrink-0 text-content-subtle" aria-hidden /> : null}
                        {e.after ? <>{e.before ? <span className="sr-only"> to </span> : null}<span>{e.after}</span></> : null}
                      </p>
                    ) : null}
                    {e.reason ? <p><span className="text-content-muted">Why: </span>{e.reason}</p> : null}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <Empty>Nothing has been changed yet.</Empty>
          )}
          <Refused refusal={refusal} className="mt-5" />
          {more ? (
            <Button
              variant="secondary"
              className="mt-5"
              loading={busy}
              onClick={async () => {
                setBusy(true);
                setRefusal(null);
                const next = await call<Page>("GET", `/api/control/history?before=${lines.at(-1)!.id}`);
                setBusy(false);
                if (next.ok) setOlder({ lines: [...(older?.lines ?? []), ...next.data.lines], more: next.data.more });
                else setRefusal(next.refusal);
              }}
            >
              Show Older Changes
            </Button>
          ) : null}
        </>
      ) : (
        <Waiting refusal={answer ? answer.refusal : null} load={load} />
      )}
    </>
  );
}

export function PagesThatBroke() {
  return <OwnersOnly><BrokenList /></OwnersOnly>;
}
const orNot = (part: string, otherwise: string) => (part === "other" ? otherwise : part);
function BrokenList() {
  const { answer, load } = useAnswer<Broken[]>("/api/control/faults");
  return (
    <>
      <Head title="Pages That Broke">When a page of Krama Control breaks, it says so here: which page and which kind of fault, never who was using it. The families’ pages don’t report yet.</Head>
      {answer?.ok ? (
        answer.data.length ? (
          <ul className={cn(panel, "overflow-hidden")}>
            {answer.data.map((f) => (
              <li key={[f.day, f.page, f.kind, f.build, f.place].join()} className="flex flex-wrap items-baseline justify-between gap-x-5 border-b border-ink-200 px-5 py-4 leading-relaxed last:border-b-0">
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <p className="font-semibold">{orNot(f.page, "A page we don’t know")}</p>
                  <p>{orNot(f.kind, "Another kind of fault")}</p>
                  <p className="text-sm text-content-muted">Version {orNot(f.build, "not known")}, at {orNot(f.place, "a place not known")}</p>
                </div>
                <p className="text-sm text-content-muted">{formatDay(f.day)}, {f.times === 1 ? "once" : `${f.times} times`}</p>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No page has reported a fault in the last 90 days.</Empty>
        )
      ) : (
        <Waiting refusal={answer ? answer.refusal : null} load={load} />
      )}
    </>
  );
}
