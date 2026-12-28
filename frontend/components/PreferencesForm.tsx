"use client";

import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { addDays } from "@/lib/dates";
import { MINUTES } from "@/lib/path";
import { CHAPTERS } from "@/lib/sample/course";
import { useHome } from "@/lib/store";
import { testInWords } from "@/lib/today";
import type { Preferences } from "@/lib/types";

const DAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" },
];

export function ChapterField({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <label className="block">
      <span className="mb-2 block font-semibold">Chapter at School Now</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 w-full max-w-md rounded-2xl border border-line-field bg-surface px-4 text-base"
      >
        {CHAPTERS.map((c) => (
          <option key={c.id} value={c.id}>
            {c.number}. {c.title}
          </option>
        ))}
      </select>
      <span className="mt-2 block text-sm text-content-muted">This outline always works on Chapter 2, Fractions. The finished product follows the chapter you pick.</span>
    </label>
  );
}

export function TimeFields({ prefs, onChange, boxes = false }: { prefs: Preferences; onChange: (p: Partial<Preferences>) => void; boxes?: boolean }) {
  const toggle = (day: number) => {
    const days = prefs.days.includes(day) ? prefs.days.filter((d) => d !== day) : [...prefs.days, day];
    if (days.length > 0) onChange({ days });
  };
  return (
    <div className="grid gap-6">
      <ChoiceChips legend="Days to Practise" name="days" look={boxes ? "days" : "chips"} multiple options={DAYS} selected={prefs.days} onToggle={toggle} />
      <ChoiceChips
        legend="Minutes a Day"
        look={boxes ? "one-of" : "chips"}
        name="minutes"
        options={MINUTES.map((m) => ({ value: m, label: `${m} Minutes` }))}
        selected={[prefs.minutes]}
        onToggle={(minutes) => onChange({ minutes })}
      />
    </div>
  );
}

export function TestField({ prefs, onChange }: { prefs: Preferences; onChange: (p: Partial<Preferences>) => void }) {
  const { today } = useHome();
  return (
    <div>
      <label className="block">
        <span className="mb-2 block font-semibold">Next School Test</span>
        <input
          type="date"
          min={today}
          max={addDays(today, 120)}
          value={prefs.testOn ?? ""}
          onChange={(e) => onChange({ testOn: e.target.value || null })}
          className="h-12 w-full max-w-60 rounded-2xl border border-line-field bg-surface px-4 text-base"
        />
      </label>
      <p role="status" className="mt-2 max-w-md text-sm leading-relaxed text-content-muted">
        {testInWords(prefs.testOn, today) ?? "Leave this empty if you don’t know yet."}
      </p>
    </div>
  );
}
