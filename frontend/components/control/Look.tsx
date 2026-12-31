import { useId } from "react";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import { Back } from "@/components/ui/Back";
import { cn } from "@/lib/utils";

/**
 * What every page of Krama Control is made of, the outline's and the real one
 * (app/control.css). The night holds the page's name, one line about it and its
 * one button. One white sheet holds everything else, a list beside the work too.
 */

/** The white sheet. What was just done, and what changes the meaning of the
 *  whole page, is said at its head: `notes`. */
export function Sheet({ label, notes, className, children }: { label?: string; notes?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <div role={label ? "region" : undefined} aria-label={label} className={cn("on-paper kc-sheet", className)}>
      {notes ? <div className="kc-notes">{notes}</div> : null}
      {children}
    </div>
  );
}

type Heading = {
  title: string;
  /** One line about the page. More than that belongs on the sheet. */
  lead?: React.ReactNode;
  /** The way back up. */
  up?: { href: string; name: string };
  /** A box or a button at the end of the title's line. */
  beside?: React.ReactNode;
};
function Top({ title, lead, up, beside }: Heading) {
  return (
    <div className="on-ink kc-top">
      {up ? <div className="kc-up"><Back href={up.href} onNight>{up.name}</Back></div> : null}
      <h1 className="kc-title">{title}</h1>
      {lead ? <div className="kc-lead">{lead}</div> : null}
      {beside ? <div className="kc-finder">{beside}</div> : null}
    </div>
  );
}

/** A page whose work needs the whole sheet: a table, or two columns of facts. */
export function Wide({ notes, label, below, children, ...top }: Heading & {
  notes?: React.ReactNode;
  label?: string;
  /** A second sheet, for what is only to read. */
  below?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="kc-page">
      <Top {...top} />
      <Sheet label={label} notes={notes}>{children}</Sheet>
      {below ? <Sheet>{below}</Sheet> : null}
    </section>
  );
}

/** A page with a pale pane beside its work: a list to choose from, or what
 *  can't be changed. Both stand on the one sheet. */
export function Beside({ side, after, notes, label, children, ...top }: Heading & {
  side?: React.ReactNode;
  /** Read after the work, and on a wide window at the foot of the pane. */
  after?: React.ReactNode;
  notes?: React.ReactNode;
  label?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="kc-page">
      <Top {...top} />
      <Sheet label={label} notes={notes} className="kc-panes">
        {side ? <div className="kc-pane">{side}</div> : null}
        <div className="kc-work">{children}</div>
        {after ? <div className="kc-pane kc-pane-foot">{after}</div> : null}
      </Sheet>
    </section>
  );
}

/** A page that only says one thing: it isn't there, or it isn't yours. */
export function Alone({ title, children, ways }: { title: string; children: React.ReactNode; ways?: React.ReactNode }) {
  return (
    <section className="kc-page">
      <div className="on-ink kc-top">
        <h1 className="kc-title">{title}</h1>
        <div className="kc-lead">{children}</div>
        {ways ? <div className="kc-buttons mt-6">{ways}</div> : null}
      </div>
    </section>
  );
}

/** Several counts at the head of a sheet, side by side. Each opens what it counts. */
export function Totals({ items }: { items: readonly { name: string; count: number; href: string; first?: boolean }[] }) {
  return (
    <ul className="kc-totals">
      {items.map(({ name, count, href, first }) => (
        <li key={name}>
          <Link href={href} className={cn("kc-total", first && count > 0 && "on-ink kc-total-first")}>
            <span className="kc-total-name">{name}</span>{" "}
            <span className="kc-total-number">{count}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** One part of a sheet, under its own name. */
export function Part({ title, count, line, children, className }: { title: string; count?: number; line?: React.ReactNode; children: React.ReactNode; className?: string }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("kc-part", className)}>
      <h2 id={id} className="kc-h2">
        {title}
        {count === undefined ? null : <>{" "}<span className="kc-count">{count}</span></>}
      </h2>
      {line ? <div className="kc-soft mt-2 leading-normal">{line}</div> : null}
      {children}
    </section>
  );
}

export function Empty({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("kc-soft mt-3 leading-normal", className)}>{children}</p>;
}

export function Tag({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "waiting" | "dark" }) {
  return <span className={cn("kc-tag", tone === "waiting" && "kc-tag-waiting", tone === "dark" && "kc-tag-dark")}>{children}</span>;
}

/** Something true of the whole page for as long as it shows. */
export function Note({ tone = "gold", icon, children }: { tone?: "gold" | "night"; icon?: React.ReactNode; children: React.ReactNode }) {
  return <div className={cn("kc-note", tone === "night" ? "on-ink kc-note-night" : "kc-note-gold")}>{icon}<div className="min-w-0 flex-1">{children}</div></div>;
}

/** So many of so many, a small block for each one. The number beside it says it
 *  in words, so this is only for the eye. */
export function Pips({ done, of, missed = false }: { done: number; of: number; missed?: boolean }) {
  return (
    <div aria-hidden className="kc-pips">
      {Array.from({ length: of }, (_, i) => <i key={i} className={i < done ? (missed ? "kc-pip-missed" : "kc-pip") : undefined} />)}
    </div>
  );
}

/** So much of the whole, as one bar: gold once all of it is there. The number
 *  beside it says it in words, so this is only for the eye. */
export function Bar({ done, of }: { done: number; of: number }) {
  return <span aria-hidden className={cn("kc-bar-of", of > 0 && done === of && "kc-bar-all")} style={{ "--kc-part": of ? done / of : 0 } as React.CSSProperties} />;
}

/** Rows of facts. */
export function Facts({ children }: { children: React.ReactNode }) {
  return <dl className="kc-facts">{children}</dl>;
}
export function Fact({ name, action, strong = false, children }: { name: React.ReactNode; action?: React.ReactNode; strong?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("kc-fact", action ? "kc-fact-acts" : null, strong && "kc-fact-strong")}>
      <dt>{name}</dt>
      <dd>{children}</dd>
      {action ? <dd className="kc-buttons">{action}</dd> : null}
    </div>
  );
}

/** A column's name, and what the whole column comes to. `unseen`: the name is
 *  only heard, because something else stands in its place. */
export type Head = string | { name: string; unseen?: boolean; end?: boolean; total?: React.ReactNode; of?: React.ReactNode };

/** A real table on a wide window. On a phone each row is a small card, and each
 *  cell says its own name. The roles are written out, because a browser may
 *  forget what a table is once its rows are laid out another way. */
export function Table({ label, heads, tall = false, children }: { label: string; heads: readonly Head[]; tall?: boolean; children: React.ReactNode }) {
  return (
    <table role="table" aria-label={label} className={cn("kc-table", tall && "kc-table-tall")}>
      <thead role="rowgroup">
        <tr role="row">
          {heads.map((head, i) => {
            const { name, unseen, end, total, of } = typeof head === "string" ? { name: head } as Exclude<Head, string> : head;
            if (!name) return <td key={i} role="cell" />;
            return (
              <th key={i} role="columnheader" scope="col" className={end ? "kc-to-end" : undefined}>
                {unseen ? <span className="sr-only">{name}</span> : name}
                {total === undefined ? null : <>{" "}<span className="kc-head-total">{total}{of === undefined ? null : <>{" "}<span className="kc-head-of">of {of}</span></>}</span></>}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody role="rowgroup">{children}</tbody>
    </table>
  );
}
export function Row({ children }: { children: React.ReactNode }) {
  return <tr role="row">{children}</tr>;
}
export function Named({ children, className }: { children: React.ReactNode; className?: string }) {
  return <th role="rowheader" scope="row" className={className}>{children}</th>;
}
export function Cell({ label, end = false, className, children }: { label?: string; end?: boolean; className?: string; children?: React.ReactNode }) {
  return <td role="cell" data-label={label} className={cn(end && "kc-to-end", className)}>{children}</td>;
}

/** What it was before a change, and what it is after. Either may be missing. */
export function FromTo({ before, after }: { before?: string; after?: string }) {
  if (!before && !after) return null;
  return (
    <>
      {before ? <span className="kc-value kc-soft"><span className="sr-only">From </span>{before}{after ? <ArrowRight className="mx-1.5 inline h-4 w-4 align-[-2px] text-content-subtle" aria-hidden /> : null}</span> : null}
      {after ? <span className="kc-value">{before ? <span className="sr-only"> to </span> : null}{after}</span> : null}
    </>
  );
}

export const Go = () => <ChevronRight className="kc-go h-5 w-5" aria-hidden />;
