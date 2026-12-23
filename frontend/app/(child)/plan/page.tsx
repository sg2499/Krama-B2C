"use client";

import Link from "next/link";
import { BuddySays } from "@/components/buddy/BuddySays";
import { useLine } from "@/components/buddy/useLine";
import { ChapterField, TestField, TimeFields } from "@/components/PreferencesForm";
import { PageTitle } from "@/components/shell/ChildShell";
import { formatDay, weekdayName } from "@/lib/dates";
import { COMING_SKILL_IDS, CURRENT_SKILL_ID, TITLES } from "@/lib/sample/course";
import { useHome } from "@/lib/store";
import { cn } from "@/lib/utils";
import { planWeek, type PlanItem } from "@/lib/week";

const MARK: Record<PlanItem["kind"], string> = {
  work: "bg-brand-600",
  check: "bg-saffron-400",
  test: "bg-coral-500",
  rest: "bg-ink-200",
};

export default function PlanPage() {
  const { today, prefs, setPrefs, records, stoppedOn } = useHome();
  const line = useLine("plan", `plan:${today}`);
  const plan = planWeek({
    today,
    prefs,
    records,
    titles: TITLES,
    stopped: stoppedOn === today,
    current: { id: CURRENT_SKILL_ID, title: TITLES[CURRENT_SKILL_ID]! },
    upNext: COMING_SKILL_IDS.map((id) => ({ id, title: TITLES[id]! })),
  });
  return (
    <>
      <PageTitle title="This Week’s Plan" />
      <BuddySays className="mb-8 max-w-2xl">
        {line}
      </BuddySays>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <ol className="relative">
          {plan.map((item, index) => (
            <li key={item.day} className="flex gap-4 pb-6 last:pb-0 sm:gap-6">
              <div className="w-20 shrink-0 pt-0.5 text-right sm:w-28">
                <p className="font-semibold">{index === 0 ? "Today" : weekdayName(item.day)}</p>
                <p className="text-sm tabular-nums text-content-muted">{formatDay(item.day).replace(/ \d{4}$/, "")}</p>
              </div>
              <div aria-hidden className="flex flex-col items-center">
                <span className={cn("mt-1.5 h-4 w-4 rounded-[5px]", MARK[item.kind])} />
                {index < plan.length - 1 ? <span className="mt-2 w-0.5 flex-1 rounded-full bg-line" /> : null}
              </div>
              <div className="min-w-0 pb-1">
                <p className={cn("font-semibold", item.kind === "rest" && "font-medium text-content-muted")}>
                  {item.skillId && item.kind !== "rest" ? (
                    <Link href={`/skill/${item.skillId}`} className="underline decoration-line-strong underline-offset-4 hover:decoration-brand-500">
                      {item.title}
                    </Link>
                  ) : (
                    item.title
                  )}
                </p>
                <p className="mt-0.5 text-sm leading-relaxed text-content-muted">{item.why}</p>
              </div>
            </li>
          ))}
        </ol>
        <section aria-labelledby="change" className="grid content-start gap-7 rounded-3xl border border-line bg-surface p-5 sm:p-6">
          <h2 id="change" className="font-display text-xl font-semibold">Change the Plan</h2>
          <TestField prefs={prefs} onChange={setPrefs} />
          <TimeFields prefs={prefs} onChange={setPrefs} />
          <ChapterField value={prefs.chapterId} onChange={(chapterId) => setPrefs({ chapterId })} />
        </section>
      </div>
    </>
  );
}
