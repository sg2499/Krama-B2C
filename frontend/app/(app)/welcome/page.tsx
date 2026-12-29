"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BuddyLarge } from "@/components/brand/Buddy";
import { LogoMark } from "@/components/brand/Logo";
import { Climb, lightAt } from "@/components/path/Climb";
import { ChapterField, DaysField, MinutesField, TestField } from "@/components/PreferencesForm";
import { SampleBar } from "@/components/shell/SampleBar";
import { TalkIcon } from "@/components/shell/TalkToSomeone";
import { Button } from "@/components/ui/Button";
import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { climbOf } from "@/lib/climb";
import { goldEnd } from "@/lib/gold";
import { WELCOME, fill } from "@/lib/lines";
import { emptyRecord, stepStates } from "@/lib/path";
import { PLAIN_WELCOME, TALK_TO_SOMEONE } from "@/lib/plain";
import { CHILD } from "@/lib/sample/family";
import { useHome } from "@/lib/store";
import type { Language, Preferences } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The first screens. With the Buddy, it says hello and asks; without it, the
 *  page does. When the Buddy is turned on later, only its hello is shown. */
export default function Welcome() {
  const { prefs, meet, meetBuddy, buddyNow, helloBefore, helloWaits, language, setLanguage, today } = useHome();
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
        gold: 2,
        body: (
          <div className="grid gap-3.5 leading-relaxed">
            <p>{say("with")}</p>
            <p>
              <strong className="font-semibold">{say("ai")}</strong> {say("wrong")}
            </p>
            <p>{say("parents")}</p>
            <div className="mt-1.5">
              <ChoiceChips<Language>
                legend="How Shall I Talk to You?"
                name="language"
                look="one-of"
                options={[
                  { value: "english", label: "English" },
                  { value: "hinglish", label: "Hinglish" },
                ]}
                selected={[language]}
                onToggle={setLanguage}
              />
            </div>
          </div>
        ),
        next: "Nice to Meet You",
      }
    : {
        say: plain("hello"),
        gold: 1,
        body: (
          <div className="grid gap-3.5 leading-relaxed">
            <p>{plain("day")}</p>
            <p>{plain("stuck")}</p>
            <p>{plain("parents")}</p>
            <div className="mt-1.5 flex items-start gap-4 border-t border-(--k-line) pt-5">
              <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line-strong text-content-brand">
                <TalkIcon />
              </span>
              <p>
                <strong className="block font-semibold">{TALK_TO_SOMEONE.title}</strong>
                {plain("someone")}
              </p>
            </div>
          </div>
        ),
        next: "Next",
      };

  const pages = helloOnly
    ? [hello]
    : [
        hello,
        { say: ask("chapter"), gold: 2, body: <ChapterField value={draft.chapterId} onChange={(chapterId) => change({ chapterId })} />, next: "Next" },
        { say: ask("time"), gold: withBuddy ? 1 : 2, body: <div className="grid gap-6"><DaysField prefs={draft} onChange={change} /><MinutesField prefs={draft} onChange={change} /></div>, next: "Next" },
        { say: ask("test"), gold: 2, body: <TestField prefs={draft} onChange={change} />, next: "See My First Day" },
      ];
  const current = pages[page]!;
  const [start, end] = goldEnd(current.say, current.gold);
  const climb = climbOf(stepStates(emptyRecord(), today));

  if (helloWaits) return null;
  return (
    <div className="k-night flex min-h-dvh flex-col">
      <SampleBar />
      <div className={cn("k-stage k-first flex-1", withBuddy && "k-meet")} style={lightAt(climb)}>
        <header className="k-edge relative z-2 flex h-(--k-head) items-center gap-2.5">
          <LogoMark className="h-10 w-10 md:h-11 md:w-11" />
          <span className="font-display text-[1.3125rem] font-semibold tracking-[-0.02em] lg:text-[1.5625rem]">Krama Home</span>
        </header>
        {withBuddy ? <BuddyLarge mood={page === 0 ? "proud" : "ready"} className="k-meet-buddy" /> : <div aria-hidden className="k-stage-climb"><Climb climb={climb} where="" /></div>}
        <main className="k-row">
          <div className="k-stage-words" aria-live="polite">
            <h1 key={page} className="k-display k-display-meet animate-fade-up">
              {start} <span className="k-goldword">{end}</span>
            </h1>
          </div>
          <div className="k-stage-card k-sheet">
            <div className="k-card-in">
              {helloOnly ? null : (
                <p className="mb-5 flex items-center gap-2 text-[0.9375rem] font-semibold text-content-muted">
                  {pages.map((p, i) => <span key={p.say} aria-hidden className={cn("h-1.5 w-7 rounded-full", i <= page ? "bg-saffron-400" : "bg-brand-100")} />)}
                  <span className="ml-2">
                    {page + 1} of {pages.length}
                  </span>
                </p>
              )}
              <div key={page} className="animate-fade-in">{current.body}</div>
              <div className="mt-7 flex gap-3">
                {page > 0 ? (
                  <Button variant="secondary" size="xl" className="px-5" onClick={() => setPage(page - 1)}>
                    Back
                  </Button>
                ) : null}
                <Button
                  size="xl"
                  className="flex-1 px-3"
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
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
