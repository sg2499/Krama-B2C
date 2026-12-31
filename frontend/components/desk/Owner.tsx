"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Alone, Cell, Empty, FromTo, Named, Row, Table, Tag, Wide } from "@/components/control/Look";
import { formatDay, formatMoment } from "@/lib/dates";
import type { Refusal } from "@/lib/desk/ask";
import { isOwner, rolesSaid, type Broken, type Line, type Person } from "@/lib/desk/staff";
import { useAnswer, Waiting } from "./Asking";
import { useDesk } from "./Desk";
import { Refused } from "./Parts";

/** The server refuses anyone else anyway. This only says so before it is asked. */
function OwnersOnly({ children }: { children: React.ReactNode }) {
  const { me } = useDesk();
  if (isOwner(me)) return children;
  return <Alone title="Only for an Owner">Your role is {rolesSaid(me.roles)}. An Owner looks after this page. Ask one if you need something on it.</Alone>;
}

const STATES: Record<Person["state"], string> = { ready: "Ready", "not set up": "Has a Start Code to Use", off: "Switched Off" };

export function People() {
  return <OwnersOnly><PeopleList /></OwnersOnly>;
}
function PeopleList() {
  const { me } = useDesk();
  const { answer, load } = useAnswer<Person[]>("/api/control/people");
  return (
    <Wide title="People at Krama" lead="Everyone who can sign in here. They are added, changed and switched off only on the server.">
      {answer?.ok ? (
        <>
          <Table tall label="People at Krama" heads={["Name", "Role", "Sign-In", { name: "Last Signed In", end: true }]}>
            {answer.data.map((p) => (
              <Row key={p.id}>
                <Named>
                  <span className="block font-bold">{p.name}{p.signInName === me.signInName ? " (you)" : ""}</span>
                  <span className="kc-soft block">Signs in as {p.signInName}</span>
                </Named>
                <Cell>{rolesSaid(p.roles)}</Cell>
                <Cell className="max-md:mt-1.5"><Tag tone={p.state === "off" ? "dark" : p.state === "ready" ? "plain" : "waiting"}>{STATES[p.state]}</Tag></Cell>
                <Cell end label={p.lastSignedInAt ? "Last signed in" : undefined}>{p.lastSignedInAt ? formatMoment(p.lastSignedInAt) : "Never signed in"}</Cell>
              </Row>
            ))}
          </Table>
          <p className="kc-foot-note">Nobody is added or changed on this page, so an open screen can’t let anybody in.</p>
        </>
      ) : (
        <Waiting refusal={answer ? answer.refusal : null} load={load} />
      )}
    </Wide>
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
    <Wide title="Change History" lead="Every change, newest first. No page, and nothing the server does, changes a line or takes one out.">
      {answer?.ok ? (
        <>
          {lines.length ? (
            <Table tall label="Changes, Newest First" heads={["When", "What Was Done", "What Changed"]}>
              {lines.map((e) => (
                <Row key={e.id}>
                  <Cell className="kc-when-who"><p>{formatMoment(e.at)}</p><p className="kc-soft kc-small">{e.who}{e.roles ? `, ${e.roles}` : ""}</p></Cell>
                  <Named><span className="block font-bold">{e.what}</span><span className="block">{e.about}</span></Named>
                  <Cell>
                    <FromTo before={e.before} after={e.after} />
                    {e.reason ? <p className={e.before || e.after ? "mt-1" : undefined}><span className="kc-soft">Why: </span>{e.reason}</p> : null}
                  </Cell>
                </Row>
              ))}
            </Table>
          ) : (
            <Empty>Nothing has been changed yet.</Empty>
          )}
          <Refused refusal={refusal} className="mt-5" />
          {more ? (
            <Button
              variant="secondary"
              size="desk"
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
    </Wide>
  );
}

export function PagesThatBroke() {
  return <OwnersOnly><BrokenList /></OwnersOnly>;
}
const orNot = (part: string, otherwise: string) => (part === "other" ? otherwise : part);
function BrokenList() {
  const { answer, load } = useAnswer<Broken[]>("/api/control/faults");
  return (
    <Wide title="Pages That Broke" lead="Which page of Krama Control broke, and how. Never who was using it. The families’ pages don’t report yet.">
      {answer?.ok ? (
        answer.data.length ? (
          <Table tall label="Pages That Broke" heads={["Page", "Fault", "Version", { name: "When", end: true }]}>
            {answer.data.map((f) => (
              <Row key={[f.day, f.page, f.kind, f.build, f.place].join()}>
                <Named className="font-bold">{orNot(f.page, "A page we don’t know")}</Named>
                <Cell>{orNot(f.kind, "Another kind of fault")}</Cell>
                <Cell label="Version">{orNot(f.build, "not known")}, at {orNot(f.place, "a place not known")}</Cell>
                <Cell end>{formatDay(f.day)}, {f.times === 1 ? "once" : `${f.times} times`}</Cell>
              </Row>
            ))}
          </Table>
        ) : (
          <Empty>No page has reported a fault in the last 90 days.</Empty>
        )
      ) : (
        <Waiting refusal={answer ? answer.refusal : null} load={load} />
      )}
    </Wide>
  );
}
