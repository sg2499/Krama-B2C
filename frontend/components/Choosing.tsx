"use client";

import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { addDays } from "@/lib/dates";
import { MINUTES } from "@/lib/path";
import { testInWords } from "@/lib/today";
import type { Preferences } from "@/lib/types";

/** What a child chooses about their week. The page says where it goes. */

const DAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" },
];

type Week = Pick<Preferences, "days" | "minutes">;
type Fields = { prefs: Week; onChange: (p: Partial<Week>) => void };

export function DaysField({ prefs, onChange }: Fields) {
  const toggle = (day: number) => {
    const days = prefs.days.includes(day) ? prefs.days.filter((d) => d !== day) : [...prefs.days, day];
    if (days.length > 0) onChange({ days });
  };
  return <ChoiceChips legend="Days to Practise" name="days" look="days" multiple options={DAYS} selected={prefs.days} onToggle={toggle} />;
}

export function MinutesField({ prefs, onChange }: Fields) {
  return <ChoiceChips legend="Minutes a Day" name="minutes" look="one-of" options={MINUTES.map((m) => ({ value: m, label: `${m} Minutes` }))} selected={[prefs.minutes]} onToggle={(minutes) => onChange({ minutes })} />;
}

/** The next test at school. `label` names the subject when there are several. */
export function TestDay({ label = "Next School Test", value, today, onChange }: { label?: string; value: string | null; today: string; onChange: (day: string | null) => void }) {
  return (
    <div>
      <label className="block">
        <span className="mb-2 block font-semibold">{label}</span>
        <input
          type="date"
          min={today}
          max={addDays(today, 120)}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value || null)}
          className="h-12 w-full max-w-(--k-field,15rem) rounded-2xl border border-line-field bg-surface px-4 text-base"
        />
      </label>
      <p role="status" className="mt-2 text-sm leading-relaxed text-content-muted">
        {testInWords(value, today) ?? "Leave this empty if you don’t know yet."}
      </p>
    </div>
  );
}
