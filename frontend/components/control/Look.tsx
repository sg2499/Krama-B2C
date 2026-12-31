import { useId } from "react";
import { ArrowRight, ChevronRight } from "lucide-react";
import { Back } from "@/components/ui/Back";
import { cn } from "@/lib/utils";

/**
 * What every page of Krama Control is made of, the outline's and the real one
 * (app/control.css). The night holds where you are and what is waiting. One
 * white block holds the work.
 */

/** The white block. What was just done, and what changes the meaning of the
 *  whole page, is said at its head: `notes`. */
export function Sheet({ label, notes, className, children }: { label?: string; notes?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <div role={label ? "region" : undefined} aria-label={label} className={cn("on-paper k-stand kc-sheet", className)}>
      {notes ? <div className="kc-notes">{notes}</div> : null}
      {children}
      <span aria-hidden className="k-stand-end" />
    </div>
  );
}

/** A page whose work needs the whole width: a table, or two columns of facts. */
export function Wide({ title, lead, up, beside, notes, label, children }: {
  title: string;
  lead?: React.ReactNode;
  /** The way back up. */
  up?: { href: string; name: string };
  /** A box or a button at the end of the title's line. */
  beside?: React.ReactNode;
  notes?: React.ReactNode;
  label?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="kc-page">
      <div className="on-ink kc-top">
        {up ? <div className="kc-up"><Back href={up.href} onNight>{up.name}</Back></div> : null}
        <h1 className="kc-title">{title}</h1>
        {lead ? <div className="kc-lead">{lead}</div> : null}
        {beside ? <div className="kc-finder">{beside}</div> : null}
      </div>
      <Sheet label={label} notes={notes}>{children}</Sheet>
    </section>
  );
}

/** A page with something in the night beside its white block. */
export function Beside({ title, lead, side, after, notes, label, children, className }: {
  title: string;
  lead?: React.ReactNode;
  side?: React.ReactNode;
  /** Read after the block, and on a wide window under `side`. */
  after?: React.ReactNode;
  notes?: React.ReactNode;
  label?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("kc-page kc-beside", className)}>
      <div className="on-ink kc-side">
        <h1 className="kc-title">{title}</h1>
        {lead ? <div className="kc-lead">{lead}</div> : null}
        {side}
      </div>
      <Sheet label={label} notes={notes}>{children}</Sheet>
      {after ? <div className="on-ink kc-after">{after}</div> : null}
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

/** One part of a white block, under its own name. */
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

/** A real table on a wide window. On a phone each row is a small card, and each
 *  cell says its own name. The roles are written out, because a browser may
 *  forget what a table is once its rows are laid out another way. */
export function Table({ label, heads, tall = false, children }: { label: string; heads: readonly (string | { name: string; end: true })[]; tall?: boolean; children: React.ReactNode }) {
  return (
    <table role="table" aria-label={label} className={cn("kc-table", tall && "kc-table-tall")}>
      <thead role="rowgroup">
        <tr role="row">
          {heads.map((head, i) => {
            const name = typeof head === "string" ? head : head.name;
            return name ? <th key={i} role="columnheader" scope="col" className={typeof head === "string" ? undefined : "kc-to-end"}>{name}</th> : <td key={i} role="cell" />;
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
