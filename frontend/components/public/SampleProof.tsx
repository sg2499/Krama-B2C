import { Check, ChevronDown, Lock } from "lucide-react";
import { Maths } from "@/components/path/Maths";
import { addDays, formatDayLong, weekdayName, type Day } from "@/lib/dates";
import { sampleProof, type ProofMoment } from "@/lib/public";
import { CHILD } from "@/lib/sample/family";
import { cn } from "@/lib/utils";

/** The home page's one big thing: the same skill, alone, and alone again a week
 *  later. Every answer opens to its working, with no script needed. */
export function SampleProof() {
  const { title, first, second, gap } = sampleProof();
  return (
    <article aria-labelledby="sample-proof" className="overflow-hidden rounded-4xl border border-line bg-surface text-content shadow-panel">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-b border-line p-5 sm:p-8">
        <div>
          <h2 id="sample-proof" className="font-display text-display-sm font-semibold sm:text-display-md">{title}</h2>
          <p className="mt-1 text-content-muted">A sample Proof Page. {CHILD.firstName} is an invented child.</p>
        </div>
        <p className="inline-flex h-8 items-center gap-1.5 rounded-full bg-jade-600 px-3.5 text-sm font-semibold text-white">
          <Check className="h-4 w-4" aria-hidden />
          Mastered
        </p>
      </header>
      <div className="grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <Moment title="Alone" moment={first} />
        <Week from={first.on} days={gap} />
        <Moment title="Alone Again" moment={second} />
      </div>
      <footer className="border-t border-line bg-surface-muted px-5 py-4 text-sm leading-relaxed text-content-muted sm:px-8">
        Marked by Krama’s fixed rules, not by AI. A skill counts as Mastered only when both days are right.
      </footer>
    </article>
  );
}

function Moment({ title, moment }: { title: string; moment: ProofMoment }) {
  return (
    <section className="p-5 sm:p-8">
      <h3 className="font-display text-xl font-semibold">{title}</h3>
      <p className="mt-0.5 font-semibold tabular-nums text-content-muted">{formatDayLong(moment.on)}</p>
      <p className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-content-brand">
        <Lock className="h-4 w-4 shrink-0" aria-hidden />
        All Maths help closed. One try each.
      </p>
      <ol className="mt-4 grid gap-3">
        {moment.items.map((item) => (
          <li key={item.id}>
            <details className="group rounded-2xl border border-line-strong open:border-line-brand open:bg-surface-brand">
              <summary className="cursor-pointer list-none rounded-2xl p-4 hover:bg-surface-brand [&::-webkit-details-marker]:hidden">
                <span className="block leading-relaxed"><Maths>{item.prompt}</Maths></span>
                <span className="mt-3 flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-jade-600 text-white">
                    <Check className="h-4 w-4" aria-hidden />
                    <span className="sr-only">Right</span>
                  </span>
                  <strong className="font-semibold"><Maths>{item.given}</Maths></strong>
                </span>
                <span className="mt-3 flex items-center gap-1 text-sm font-semibold text-content-brand">
                  See the Working
                  <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden />
                </span>
              </summary>
              <p className="px-4 pb-4 leading-relaxed"><Maths>{item.working}</Maths></p>
            </details>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** The days between the two checks, one square each: the part no score shows. */
function Week({ from, days }: { from: Day; days: number }) {
  const dates = Array.from({ length: days }, (_, i) => addDays(from, i + 1));
  return (
    <div className="flex flex-col items-center justify-center gap-3 border-y border-line bg-surface-sunken px-4 py-5 md:border-x md:border-y-0 md:px-5">
      <p className="text-center font-display text-lg font-semibold leading-tight md:w-20">{days} Days Later</p>
      <ol aria-hidden className="flex gap-1.5 md:flex-col">
        {dates.map((day, i) => (
          <li
            key={day}
            className={cn(
              "flex h-10 w-9 flex-col items-center justify-center rounded-lg text-xs font-semibold leading-tight tabular-nums md:w-10",
              i === days - 1 ? "bg-jade-600 text-white" : "border border-line-strong bg-surface text-content-muted",
            )}
          >
            <span>{weekdayName(day).slice(0, 3)}</span>
            <span>{Number(day.slice(8))}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
