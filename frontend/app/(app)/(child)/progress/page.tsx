"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { StatusTag } from "@/components/StatusTag";
import { formatDay } from "@/lib/dates";
import { begunOf, bookOf, type Begun, type Book } from "@/lib/book";
import { leadOf } from "@/lib/learnView";
import { followUpOpensOn, type SkillStatus } from "@/lib/path";
import { useHome } from "@/lib/store";
import type { SkillRecord } from "@/lib/types";
import { useTodayJob } from "@/lib/useTodayJob";

const day = (on: string) => formatDay(on).replaceAll(" ", "\u00a0");

function lineFor(status: SkillStatus, record: SkillRecord): string {
  if (status === "mastered") return `Alone, twice. Proved on ${day(record.followup!.finishedOn!)}.`;
  if (status === "proved-once") return `Alone, once. The second check opens on ${day(followUpOpensOn(record)!)}.`;
  if (status === "ready-again") return "The second check is open now.";
  if (status === "not-yet") return record.recoveredOn ? "Your Recovery Session is done. A fresh check comes next." : "A check showed a gap. A Recovery Session comes next.";
  return "You are part of the way up.";
}

export default function ProgressPage() {
  const { records, today, prefs } = useHome();
  const { job } = useTodayJob();
  const book = bookOf(records, today);
  const { cards, mastered } = begunOf(records, today);
  // The light stands where today's work is, the same chapter Learn opens on.
  const here = leadOf({ job, classChapterId: prefs.chapterId, records, today }).chapter.id;
  return (
    <>
      <section className="k-night k-under-top k-progress" style={{ "--k-rows": book.rows, "--k-towers": book.towers.length } as React.CSSProperties}>
        <div className="k-row">
          <div className="on-ink k-progress-words">
            <h1 className="k-progress-title">Progress</h1>
            <p className="k-lead k-night-soft mt-4 max-w-[23em]">A skill counts only when you have done it alone, twice, about a week apart.</p>
          </div>
          <ul aria-label="All Your Skills" className="on-ink k-key">
            {book.counts.map(({ status, name, count }) => (
              <li key={status}>
                <i aria-hidden className="k-brick" data-is={status} />
                {name}
                <b>{count}</b>
              </li>
            ))}
          </ul>
          <Wall book={book} here={here} />
        </div>
      </section>
      <section aria-labelledby="begun" className="k-paper">
        <div className="k-edge">
          <h2 id="begun" className="k-paper-title">Skills You Have Begun</h2>
          {cards.length ? (
            <ul className="k-begun">
              {cards.map((s) => (
                <li key={s.id}>
                  <Card skill={s} />
                </li>
              ))}
            </ul>
          ) : mastered.length ? null : (
            <p className="mt-4 leading-relaxed text-content-muted">You haven’t begun a skill yet. Each one you begin shows here.</p>
          )}
          {mastered.length ? <Mastered skills={mastered} /> : null}
        </div>
      </section>
    </>
  );
}

function Card({ skill: { id, title, status, record } }: { skill: Begun }) {
  const proof = status !== "learning";
  return (
    <Link href={proof ? `/proof/${id}` : `/skill/${id}`} className="k-begun-card">
      <StatusTag status={status} />
      <strong>{title}</strong>
      <span className="k-begun-line">{lineFor(status, record)}</span>
      <span className="k-begun-way">{proof ? "Open the Proof Page" : "Open the Skill"}</span>
    </Link>
  );
}

const SHOWN = 9;

/** The newest first, and the rest one press away. */
function Mastered({ skills }: { skills: Begun[] }) {
  const [all, setAll] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const showAll = () => {
    setAll(true);
    // The button goes, so the keyboard goes on from the heading.
    heading.current?.focus({ preventScroll: true });
  };
  const shown = all ? skills : skills.slice(0, SHOWN);
  return (
    <section aria-labelledby="mastered" className="mt-14">
      <div className="flex flex-wrap items-center justify-between gap-x-6">
        <h3 id="mastered" ref={heading} tabIndex={-1} className="k-paper-title outline-hidden">Mastered</h3>
        {skills.length > SHOWN && !all ? (
          <button type="button" onClick={showAll} className="min-h-11 font-semibold text-content-brand underline decoration-saffron-400 decoration-2 underline-offset-[6px]">
            Show All {skills.length}
          </button>
        ) : null}
      </div>
      <ul className="k-mastered">
        {shown.map(({ id, title, record }) => (
          <li key={id}>
            <Link href={`/proof/${id}`}>
              <span className="min-w-0">{title}</span>
              <span className="k-mastered-day">{formatDay(record.followup!.finishedOn!)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Every chapter a tower, every skill a brick. On a wide screen a tower can be
 *  chosen, with the mouse or the arrow keys. On a narrow one they are too thin
 *  for a finger, so the wall is a picture and the two arrows choose. */
function Wall({ book: { towers }, here }: { book: Book; here: string }) {
  const [chosen, setChosen] = useState(here);
  const at = Math.max(0, towers.findIndex((t) => t.id === chosen));
  const tower = towers[at]!;
  const step = (by: number) => setChosen(towers[(at + by + towers.length) % towers.length]!.id);
  return (
    <div className="on-ink k-wall-side">
      <fieldset className="k-wall">
        <legend className="sr-only">Choose a Chapter</legend>
        {towers.map((t, i) => (
          <label key={t.id} className="k-tower" style={{ "--i": i } as React.CSSProperties}>
            <input type="radio" name="tower" checked={t.id === tower.id} onChange={() => setChosen(t.id)} />
            <span className="sr-only">
              Chapter {t.number}, {t.title}, {t.mastered} of {t.blocks.length} Mastered
            </span>
            {t.id === here ? <span aria-hidden className="k-ball" /> : null}
            <span aria-hidden className="k-tower-bricks">
              {t.blocks.map((status, n) => (
                <i key={n} className="k-brick" data-is={status} />
              ))}
            </span>
            <span aria-hidden className="k-tower-number">{t.number}</span>
          </label>
        ))}
      </fieldset>
      <div className="k-chosen">
        <p aria-live="polite">
          <strong>
            {tower.number}. {tower.title}
          </strong>
          <span>
            {tower.mastered} of {tower.blocks.length} Mastered
          </span>
        </p>
        <div className="k-chosen-arrows">
          <button type="button" aria-label="The Chapter Before" onClick={() => step(-1)}>
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </button>
          <button type="button" aria-label="The Next Chapter" onClick={() => step(1)}>
            <ChevronRight className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <Link href={`/learn/${tower.id}`}>Open the Chapter</Link>
      </div>
    </div>
  );
}
