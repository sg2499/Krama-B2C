"use client";

import Link from "next/link";
import { ChevronRight, FlaskConical, Flag, MessageCircleWarning, ShieldQuestion, Users } from "lucide-react";
import { formatDay, formatDayFull } from "@/lib/dates";
import { ago, needs, type Need } from "@/lib/control/view";
import { SAMPLE_START } from "@/lib/sample/family";
import { cn } from "@/lib/utils";
import { useControl } from "./ControlStore";
import { BuddyIsOff, Empty, Head, panel, Section } from "./Parts";
import { CantRead } from "./Review";

const ICONS = { worry: MessageCircleWarning, reply: Flag, dispute: ShieldQuestion, waiting: Users, trial: FlaskConical };

function NeedRow({ need, age }: { need: Need; age: string }) {
  const Icon = ICONS[need.kind];
  const urgent = need.kind === "worry";
  return (
    <li className="border-b border-ink-200 last:border-b-0">
      <Link href={need.href} className={cn("flex items-center gap-4 px-5 py-3.5 focus-visible:-outline-offset-4", urgent ? "on-ink bg-ink-900 text-white hover:bg-ink-800 focus-visible:outline-saffron-200" : "hover:bg-surface-brand")}>
        <Icon className={cn("h-6 w-6 shrink-0", urgent ? "text-saffron-300" : "text-content-brand")} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-4">
            <span className="font-semibold">{need.title}</span>
            <span className={cn("text-sm", urgent ? "text-white/80" : "text-content-muted")}>{age}</span>
          </span>
          <span className={cn("block leading-relaxed", urgent ? "" : "line-clamp-2 text-content-muted")}>{need.line}</span>
        </span>
        <ChevronRight className={cn("h-5 w-5 shrink-0", urgent ? "text-white/70" : "text-content-faint")} aria-hidden />
      </Link>
    </li>
  );
}

/** What needs a person, most urgent first. The counts come after it. */
export function ControlToday() {
  const { view } = useControl();
  const list = needs(view);
  return (
    <>
      <Head title="Today">{formatDayFull(view.today)}</Head>
      {view.childReadable ? null : <CantRead />}
      <BuddyIsOff>Nobody can write to it, so no new worrying message can come from it.</BuddyIsOff>
      <Section title="Needs You" count={list.length} className="mt-0">
        {list.length ? (
          <ul className={cn(panel, "overflow-hidden")}>{list.map((n) => <NeedRow key={`${n.kind}-${n.key}`} need={n} age={capital(ago(n.on, view.today))} />)}</ul>
        ) : (
          <Empty>Nothing is waiting for you. The Buddy can miss a worrying message, so this doesn’t mean that every child is safe.</Empty>
        )}
      </Section>
      <Section title="How It Is Going">
        <dl className={cn(panel, "grid overflow-hidden md:grid-cols-2")}>
          {view.counts.map((c) => (
            <div key={c.label} className="-mb-px grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 border-b border-ink-200 px-5 py-3.5 leading-relaxed md:odd:border-r">
              <dt className="contents"><span className="font-semibold">{c.label}</span><span className="col-span-2 row-start-2 text-sm text-content-muted">Of {c.who}</span></dt>
              <dd className="col-start-2 row-start-1 whitespace-nowrap font-display text-xl font-semibold tabular-nums">{c.done} of {c.of}</dd>
            </div>
          ))}
        </dl>
        {view.movedOn ? <p className="mt-4 leading-relaxed text-content-muted">The invented families stand still on {formatDay(SAMPLE_START)}. Only the sample child’s own days move on.</p> : null}
        <div className="mt-4 grid gap-2 leading-relaxed text-content-muted">
          <p><strong className="font-semibold text-content">Waiting for our lawyer:</strong> how many Sunday Pages are opened. Counting it may be tracking.</p>
          <p><strong className="font-semibold text-content">Not open yet:</strong> families who pay, and families who renew.</p>
          <p><strong className="font-semibold text-content">Never counted:</strong> who opened Talk to Someone. The page promises that Krama is not told.</p>
        </div>
      </Section>
    </>
  );
}

const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);
