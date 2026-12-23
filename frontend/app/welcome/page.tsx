"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { BuddyFace } from "@/components/brand/Buddy";
import { ChapterField, TestField, TimeFields } from "@/components/PreferencesForm";
import { SampleBar } from "@/components/shell/SampleBar";
import { Button } from "@/components/ui/Button";
import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { WELCOME, fill } from "@/lib/lines";
import { CHILD } from "@/lib/sample/family";
import { useHome } from "@/lib/store";
import type { Language, Preferences } from "@/lib/types";

export default function Welcome() {
  const { prefs, meet, language, setLanguage } = useHome();
  const router = useRouter();
  const [draft, setDraft] = useState<Preferences>(prefs);
  const [page, setPage] = useState(0);
  const change = (p: Partial<Preferences>) => setDraft((d) => ({ ...d, ...p }));

  /** The Buddy's own sentences, in the language picked on this very screen. */
  const say = (line: keyof typeof WELCOME) => fill(WELCOME[line][language === "hinglish" ? "hi" : "en"], { name: CHILD.firstName });

  const pages = [
    {
      say: say("hello"),
      body: (
        <ul className="grid gap-4 text-lg leading-relaxed">
          <li>{say("with")}</li>
          <li>
            <strong className="font-semibold">{say("ai")}</strong> {say("wrong")}
          </li>
          <li>{say("parents")}</li>
          <li>
            <ChoiceChips<Language>
              legend="How Shall I Talk to You?"
              name="language"
              options={[
                { value: "english", label: "English" },
                { value: "hinglish", label: "Hinglish" },
              ]}
              selected={[language]}
              onToggle={setLanguage}
            />
          </li>
        </ul>
      ),
      next: "Nice to Meet You",
    },
    { say: say("chapter"), body: <ChapterField value={draft.chapterId} onChange={(chapterId) => change({ chapterId })} />, next: "Next" },
    { say: say("time"), body: <TimeFields prefs={draft} onChange={change} />, next: "Next" },
    { say: say("test"), body: <TestField prefs={draft} onChange={change} />, next: "See My First Day" },
  ];
  const current = pages[page]!;

  return (
    <div className="flex min-h-dvh flex-col">
      <SampleBar />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-5 pb-8 pt-8 sm:pt-16">
        <p className="text-sm font-semibold text-content-subtle">
          {page + 1} of {pages.length}
        </p>
        <div className="mt-4 flex items-center gap-4">
          <BuddyFace mood={page === 0 ? "proud" : "ready"} className="h-20 w-20 sm:h-24 sm:w-24" />
          <h1 key={page} className="animate-fade-up font-display text-display-sm font-semibold sm:text-display-md">
            {current.say}
          </h1>
        </div>
        <div key={`b${page}`} className="mt-8 flex-1 animate-fade-in sm:flex-none">
          {current.body}
        </div>
        <div className="mt-10 flex items-center gap-3">
          {page > 0 ? (
            <Button variant="ghost" size="lg" leadingIcon={<ChevronLeft className="h-4 w-4" />} onClick={() => setPage(page - 1)}>
              Back
            </Button>
          ) : null}
          <Button
            size="lg"
            variant="accent"
            className="flex-1 sm:flex-none"
            onClick={() => {
              if (page < pages.length - 1) return setPage(page + 1);
              meet(draft);
              router.push("/today");
            }}
          >
            {current.next}
          </Button>
        </div>
      </main>
    </div>
  );
}
