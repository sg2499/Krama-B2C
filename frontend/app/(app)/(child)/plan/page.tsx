"use client";

import Link from "next/link";
import { BuddyFace } from "@/components/brand/Buddy";
import { useLine } from "@/components/buddy/useLine";
import { ChapterField, DaysField, MinutesField, TestField } from "@/components/PreferencesForm";
import { formatDay, weekdayName } from "@/lib/dates";
import { COMING_SKILL_IDS, CURRENT_SKILL_ID, TITLES } from "@/lib/sample/course";
import { useHome } from "@/lib/store";
import { cn } from "@/lib/utils";
import { planWeek } from "@/lib/week";
import { planDays, type PlanDay } from "@/lib/weekView";

export default function PlanPage() {
  const { today, prefs, setPrefs, records, stoppedOn, withBuddy } = useHome();
  const line = useLine("plan", `plan:${today}`);
  const days = planDays(
    planWeek({
      today,
      prefs,
      records,
      titles: TITLES,
      stopped: stoppedOn === today,
      current: { id: CURRENT_SKILL_ID, title: TITLES[CURRENT_SKILL_ID]! },
      upNext: COMING_SKILL_IDS.map((id) => ({ id, title: TITLES[id]! })),
    }),
  );
  return (
    <>
      <section className="k-night k-under-top k-plan">
        <div className="k-row">
          <h1 className="on-ink k-plan-title">This Week’s Plan</h1>
          <div className="on-ink k-plan-said">
            {withBuddy ? <BuddyFace className="k-plan-face" /> : null}
            <p>
              {withBuddy ? <span className="sr-only">Krama Buddy says: </span> : null}
              {line}
            </p>
          </div>
          <ol className="k-week-days">
            {days.map((day, i) => (
              <Day key={day.day} day={day} now={i === 0} />
            ))}
          </ol>
        </div>
      </section>
      <section aria-labelledby="change" className="k-paper k-change">
        <div className="k-row">
          <h2 id="change" className="k-paper-title">Change the Plan</h2>
          <div className="k-change-wide"><DaysField prefs={prefs} onChange={setPrefs} /></div>
          <div><MinutesField prefs={prefs} onChange={setPrefs} /></div>
          <div className="k-change-wide"><TestField prefs={prefs} onChange={setPrefs} /></div>
          <div><ChapterField value={prefs.chapterId} onChange={(chapterId) => setPrefs({ chapterId })} /></div>
        </div>
      </section>
    </>
  );
}

/** One day. The first day of a block holds its name, as wide as the block; the
 *  days after it say the name only to a child who hears the page. */
function Day({ day, now }: { day: PlanDay; now: boolean }) {
  const { name, skillId, kind } = day;
  return (
    <li className={cn("k-wd", `k-wd-${kind}`, now && "k-wd-now", day.first && "k-wd-first", day.last && "k-wd-last")} style={{ "--n": day.span } as React.CSSProperties}>
      <p className="k-wd-day">
        <strong>{now ? "Today" : weekdayName(day.day)}</strong>
        <span>{formatDay(day.day).replace(/ \d{4}$/, "")}</span>
      </p>
      {!name ? null : day.first ? (
        <p className={cn("k-wd-name", day.span === 1 && "k-wd-name-one", day.long && "k-wd-name-long")}>{skillId ? <Link href={`/skill/${skillId}`}>{name}</Link> : name}</p>
      ) : (
        <span className="sr-only">{name}</span>
      )}
      <div className="k-wd-in">
        {now ? <span aria-hidden className="k-ball" /> : null}
        <p className="k-wd-part">{day.part}</p>
        <p className="k-wd-why">{day.why}</p>
        {day.last ? <span aria-hidden className="k-wd-end" /> : null}
      </div>
    </li>
  );
}
