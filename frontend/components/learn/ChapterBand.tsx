import { cn } from "@/lib/utils";

/** The top of Learn and of a chapter: its number, its name, and one white card. */
export function ChapterBand({ number, above, title, line, children }: { number?: number; above?: React.ReactNode; title: string; line?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="k-night k-under-top k-band">
      <div className="k-row">
        <div className="on-ink k-band-words">
          {number === undefined ? null : <span aria-hidden className={cn("k-numeral", number > 9 && "k-numeral-two")}>{number}</span>}
          <div className="min-w-0">
            {above}
            <h1 className="k-band-title">{title}</h1>
            {line ? <p className="k-lead k-night-soft mt-3">{line}</p> : null}
          </div>
        </div>
        <div className="k-band-card k-sheet">
          <div className="k-card-in">{children}</div>
        </div>
      </div>
    </section>
  );
}

/** Three numbers in a row, each counted from the child's own record. */
export function ChapterCounts({ skills, mastered, learning }: { skills: number; mastered: number; learning: number }) {
  return (
    <dl className="k-counts">
      {([["Skills", skills], ["Mastered", mastered], ["in Progress", learning]] as const).map(([name, count]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{count}</dd>
        </div>
      ))}
    </dl>
  );
}
