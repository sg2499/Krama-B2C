"use client";

import { TestDay } from "@/components/Choosing";
import { CHAPTERS } from "@/lib/sample/course";
import { useHome } from "@/lib/store";
import type { Preferences } from "@/lib/types";

export function ChapterField({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <label className="block">
      <span className="mb-2 block font-semibold">Chapter at School Now</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 w-full max-w-(--k-field,28rem) rounded-2xl border border-line-field bg-surface px-4 text-base"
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

export { DaysField, MinutesField } from "@/components/Choosing";

export function TestField({ prefs, onChange }: { prefs: Preferences; onChange: (p: Partial<Preferences>) => void }) {
  const { today } = useHome();
  return <TestDay value={prefs.testOn} today={today} onChange={(testOn) => onChange({ testOn })} />;
}
