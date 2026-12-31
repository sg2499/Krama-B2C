"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { formatDay, formatDayFull } from "@/lib/dates";
import { ago, needs, type Need, type View } from "@/lib/control/view";
import { SAMPLE_START } from "@/lib/sample/family";
import { cn } from "@/lib/utils";
import { useControl } from "./ControlStore";
import { Beside, BuddyIsOff, CantRead, Pips } from "./Parts";

/** What waits, by kind: the name of its tower, and the heading of its lines. The
 *  first one's heading says what it may mean. A change being tried is Krama's own
 *  doing and waits for nobody, so it has lines and no tower. */
const KINDS: { kind: Need["kind"]; name: string; heading?: string; href?: string }[] = [
  { kind: "worry", name: "Worrying Messages", heading: "A Child May Be in Danger", href: "/control/review/worrying" },
  { kind: "reply", name: "Flagged Replies", href: "/control/review/replies" },
  { kind: "dispute", name: "Disputed Questions", href: "/control/review/questions" },
  { kind: "waiting", name: "Families Waiting", href: "/control/families" },
  { kind: "trial", name: "Changes Being Tried" },
];
/** A tower is never drawn higher. Above this its top fades, and the number says
 *  how many there are. */
const HIGHEST = 6;

/** What needs a person, most urgent first. The counts come after it. */
export function ControlToday() {
  const { view } = useControl();
  const list = needs(view);
  const kinds = KINDS.map((k) => ({ ...k, waiting: list.filter((n) => n.kind === k.kind) }));
  return (
    <>
      <Beside
        title="Today"
        lead={formatDayFull(view.today)}
        className="kc-first"
        label={`Needs You, ${list.length}`}
        notes={
          <>
            <CantRead />
            <BuddyIsOff>Nobody can write to it, so no new worrying message can come from it.</BuddyIsOff>
          </>
        }
        side={
          <ul className="kc-towers">
            {kinds.map(({ kind, name, href, waiting }) => (href ? <Tower key={kind} name={name} count={waiting.length} first={kind === "worry"} href={href} /> : null))}
          </ul>
        }
      >
        {list.length ? (
          <ul className="kc-kinds">
            {kinds.filter((k) => k.waiting.length).map(({ kind, name, heading, waiting }) => (
              <li key={kind} className={kind === "worry" ? "on-ink kc-kind-first" : undefined}>
                <h2 className="kc-kind-name">{heading ?? name}</h2>
                <ul>
                  {waiting.map((n) => (
                    <li key={n.key}>
                      <Link href={n.href} className="kc-row">
                        <span className="line-clamp-2">{n.line}</span>
                        <span className="kc-age">{capital(ago(n.on, view.today))}</span>
                        <ChevronRight className="h-4 w-4" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        ) : (
          <>
            <div className="kc-calm">
              <p className="kc-h2">Nothing is waiting for you.</p>
              <p className="mt-2">The Buddy can miss a worrying message, so this doesn’t mean that every child is safe.</p>
            </div>
            <Going view={view} />
          </>
        )}
      </Beside>
      {list.length ? <div className="kc-pale"><Going view={view} /></div> : null}
    </>
  );
}

function Tower({ name, count, first, href }: { name: string; count: number; first: boolean; href: string }) {
  const drawn = Math.min(count, HIGHEST);
  return (
    <li>
      <Link href={href} className={cn("kc-tower", first && count && "kc-tower-first")}>
        <span aria-hidden className={cn("block kc-pile", first && "kc-pile-first", !count && "kc-pile-none", count > HIGHEST && "kc-pile-more")} style={{ "--kc-of": drawn } as React.CSSProperties}>
          {Array.from({ length: drawn }, (_, i) => <i key={i} />)}
        </span>
        <span className="kc-tower-words">
          <span className="kc-tower-number">{count}</span>{" "}
          <span className="kc-tower-name">{name}</span>
        </span>
      </Link>
    </li>
  );
}

function Going({ view }: { view: View }) {
  return (
    <section aria-labelledby="going" className="kc-going">
      <h2 id="going" className="kc-h2">How It Is Going</h2>
      <dl className="kc-counts">
        {view.counts.map((c) => (
          <div key={c.label}>
            <dt><span className="font-bold">{c.label}</span><span className="kc-of">Of {c.who}</span></dt>
            <dd className="kc-figure whitespace-nowrap">{c.done} of {c.of}</dd>
            <dd aria-hidden className="kc-marks"><Pips done={c.done} of={c.of} /></dd>
          </div>
        ))}
      </dl>
      {view.movedOn ? <p className="kc-soft leading-normal">The invented families stand still on {formatDay(SAMPLE_START)}. Only the sample child’s own days move on.</p> : null}
      <div className="kc-asides">
        <p><strong className="font-bold">Waiting for our lawyer:</strong> how many Sunday Pages are opened. Counting it may be tracking.</p>
        <p><strong className="font-bold">Not open yet:</strong> families who pay, and families who renew.</p>
        <p><strong className="font-bold">Never counted:</strong> who opened Talk to Someone. The page promises that Krama is not told.</p>
      </div>
    </section>
  );
}

const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);
