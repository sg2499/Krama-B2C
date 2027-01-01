"use client";

import { useState } from "react";
import Link from "next/link";
import { Climb, lightAt } from "@/components/path/Climb";
import { Button } from "@/components/ui/Button";
import { Refused } from "@/components/ui/Refused";
import { climbOf } from "@/lib/climb";
import { formatDayLong } from "@/lib/dates";
import { daysInWords, subjectLine } from "@/lib/home/child";
import { emptyRecord, stepStates } from "@/lib/path";
import { useChild } from "./Home";
import { SignOut } from "./SignOut";
import { useChoices } from "./useChoices";

/** There is no work on the server yet, and the page says so. */
export function Today() {
  const { me } = useChild();
  const { choices, refusal, load } = useChoices();
  const [leaving, setLeaving] = useState(false);
  const climb = climbOf(stepStates(emptyRecord(), me.today));
  return (
    <div className="k-stage k-under-top" style={lightAt(climb)}>
      <div aria-hidden className="k-stage-climb"><Climb climb={climb} where="" /></div>
      <div className="k-row">
        <div className="on-ink k-stage-words">
          <p className="font-semibold text-saffron-200">Hello, {me.firstName}</p>
          <h1 className="k-display k-display-long mt-1.5">Your Path <span className="k-goldword">Starts Soon</span></h1>
        </div>
        <div className="k-stage-card k-sheet">
          <section aria-labelledby="job" className="k-card-in">
            <p className="text-[0.9375rem] text-content-muted">{formatDayLong(me.today)}</p>
            <h2 id="job" className="mt-0.5 font-display text-[1.875rem] font-semibold leading-[1.15] tracking-[-0.02em]">Nothing to Do Yet</h2>
            <p className="mt-1.5 leading-relaxed text-content-muted">Your first job comes here when your chapter is ready. You don’t need to do anything until then.</p>
          </section>
          <section aria-labelledby="choices" className="k-card-foot">
            <div className="flex flex-wrap items-center justify-between gap-x-4">
              <h2 id="choices" className="font-display text-xl font-semibold">What You Chose</h2>
              {choices ? <Link href="/welcome" className="inline-flex min-h-11 items-center font-semibold text-content-brand underline decoration-saffron-400 decoration-2 underline-offset-[6px]">Change This</Link> : null}
            </div>
            {choices ? (
              <dl className="k-pairs">
                <div>
                  <dt>Your Days</dt>
                  <dd>{daysInWords(choices.days)}, {choices.minutes} minutes a day</dd>
                </div>
                {choices.subjects.map((s) => (
                  <div key={s.courseId}>
                    <dt>{s.subject}</dt>
                    <dd>{subjectLine(s, me.today)}</dd>
                  </div>
                ))}
              </dl>
            ) : refusal ? (
              <div className="mt-2 grid gap-3">
                <Refused refusal={refusal} />
                <Button variant="secondary" size="lg" onClick={() => void load()}>Try Again</Button>
              </div>
            ) : (
              <p role="status" className="mt-1 text-content-muted">Opening what you chose</p>
            )}
          </section>
          <button type="button" onClick={() => setLeaving(true)} className="flex min-h-14 w-full items-center gap-2 border-t border-(--k-line) px-6 font-semibold text-content-brand underline underline-offset-4 md:px-9">
            Not {me.firstName}?
          </button>
        </div>
      </div>
      <SignOut open={leaving} onClose={() => setLeaving(false)} />
    </div>
  );
}
