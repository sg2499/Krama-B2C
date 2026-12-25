"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { BuddyFace } from "@/components/brand/Buddy";
import { LogoMark } from "@/components/brand/Logo";
import { ChapterField, TestField, TimeFields } from "@/components/PreferencesForm";
import { SampleBar } from "@/components/shell/SampleBar";
import { TalkIcon } from "@/components/shell/TalkToSomeone";
import { Button } from "@/components/ui/Button";
import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { WELCOME, fill } from "@/lib/lines";
import { PLAIN_WELCOME, TALK_TO_SOMEONE } from "@/lib/plain";
import { CHILD } from "@/lib/sample/family";
import { useHome } from "@/lib/store";
import type { Language, Preferences } from "@/lib/types";

/** The first screens. With the Buddy, it says hello and asks; without it, the
 *  page does. When the Buddy is turned on later, only its hello is shown. */
export default function Welcome() {
  const { prefs, meet, meetBuddy, buddyNow, helloBefore, helloWaits, language, setLanguage } = useHome();
  const router = useRouter();
  const [draft, setDraft] = useState<Preferences>(prefs);
  const [page, setPage] = useState(0);
  // Whether it was the Buddy who said hello on the first of these. If it was off
  // for everyone just then, the page goes on asking, and the hello comes later.
  const [heard, setHeard] = useState(false);
  const withBuddy = (buddyNow === "with" || buddyNow === "not-met") && (page === 0 || heard);
  // Fixed when the page opens, so finishing the hello can't change it into the
  // full first meeting on the way out.
  const [helloOnly] = useState(() => helloBefore("/welcome"));
  // Opened by hand while a check is open: the check comes first.
  useEffect(() => {
    if (helloWaits) router.replace("/today");
  }, [helloWaits, router]);
  const change = (p: Partial<Preferences>) => setDraft((d) => ({ ...d, ...p }));

  /** The Buddy's own sentences, in the language picked on this very screen. */
  const say = (line: keyof typeof WELCOME) => fill(WELCOME[line][language === "hinglish" ? "hi" : "en"], { name: CHILD.firstName });
  const plain = (line: keyof typeof PLAIN_WELCOME) => fill(PLAIN_WELCOME[line], { name: CHILD.firstName });
  const ask = (line: "chapter" | "time" | "test") => (withBuddy ? say(line) : plain(line));

  const hello = withBuddy
    ? {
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
      }
    : {
        say: plain("hello"),
        body: (
          <ul className="grid gap-4 text-lg leading-relaxed">
            <li>{plain("day")}</li>
            <li>{plain("stuck")}</li>
            <li>{plain("parents")}</li>
            <li className="flex items-start gap-4 rounded-3xl border border-line bg-surface p-5">
              <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line-strong text-content-brand">
                <TalkIcon />
              </span>
              <span>
                <strong className="block font-semibold">{TALK_TO_SOMEONE.title}</strong>
                {plain("someone")}
              </span>
            </li>
          </ul>
        ),
        next: "Next",
      };

  const pages = helloOnly
    ? [hello]
    : [
        hello,
        { say: ask("chapter"), body: <ChapterField value={draft.chapterId} onChange={(chapterId) => change({ chapterId })} />, next: "Next" },
        { say: ask("time"), body: <TimeFields prefs={draft} onChange={change} />, next: "Next" },
        { say: ask("test"), body: <TestField prefs={draft} onChange={change} />, next: "See My First Day" },
      ];
  const current = pages[page]!;

  if (helloWaits) return null;
  return (
    <div className="flex min-h-dvh flex-col">
      <SampleBar />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-5 pb-8 pt-8 sm:pt-16">
        {helloOnly ? null : (
          <p className="text-sm font-semibold text-content-subtle">
            {page + 1} of {pages.length}
          </p>
        )}
        <div className="mt-4 flex items-center gap-4">
          {withBuddy ? <BuddyFace mood={page === 0 ? "proud" : "ready"} className="h-20 w-20 sm:h-24 sm:w-24" /> : page === 0 ? <LogoMark className="h-14 w-14 shrink-0 sm:h-16 sm:w-16" /> : null}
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
              if (page === 0) setHeard(withBuddy);
              if (page < pages.length - 1) return setPage(page + 1);
              if (helloOnly) meetBuddy(withBuddy);
              else meet(draft, heard);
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
