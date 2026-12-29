"use client";

import { useEffect, useState } from "react";
import { BuddyLarge, type LargeMood } from "@/components/brand/Buddy";
import { BuddyTalk, OldMessages } from "@/components/buddy/BuddyTalk";
import { useLine } from "@/components/buddy/useLine";
import { ButtonLink } from "@/components/ui/Button";
import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { helplines } from "@/lib/buddy";
import { TALK_TO_SOMEONE } from "@/lib/plain";
import { CHILD } from "@/lib/sample/family";
import { useHome } from "@/lib/store";
import type { BuddyNow } from "@/lib/talk";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function BuddyPage() {
  const { withBuddy } = useHome();
  return withBuddy ? <WithBuddy /> : <WithoutBuddy />;
}

const FACES: readonly LargeMood[] = ["ready", "waiting"];

function WithBuddy() {
  const { language, setLanguage, lock, mode, today, chat, dangerToday } = useHome();
  const hello = useLine(mode === "check" ? "hello-check" : mode === "start" ? "hello-start" : "hello-any", `buddy:${today}:${mode}`, { name: CHILD.firstName });
  // A number to call is waiting. The page is quiet then: no smile, no big hello,
  // and the reply that gave the number is in view with it.
  const care = helplines(chat, dangerToday).length > 0;
  // Each visit begins with a clear page. What was said before is one press away.
  const [from] = useState(chat.length);
  const [before, setBefore] = useState(care);
  useEffect(() => {
    if (window.location.hash === "#before") setBefore(true);
  }, []);
  const old = mode !== "check" && from > 0;
  return (
    <section className="k-night k-under-top k-talking">
      <div className="k-row">
        <div className={cn("on-ink k-pal", care && "k-pal-quiet")}>
          {care ? null : <BuddyLarge mood={lock ? "waiting" : "ready"} moods={FACES} className="k-pal-face" />}
          <h1 className="k-pal-name">Krama Buddy</h1>
          <p className="k-night-soft k-pal-line">An AI, with you at every step. Your parents can read this.</p>
          <div className="k-pal-language">
            <ChoiceChips<Language>
              legend="Language the Buddy uses"
              hideLegend
              name="language"
              look="one-of-night"
              options={[
                { value: "english", label: "English" },
                { value: "hinglish", label: "Hinglish" },
              ]}
              selected={[language]}
              onToggle={setLanguage}
            />
          </div>
        </div>
        <div className="on-ink k-talk-side">
          {old && !before ? (
            <button type="button" onClick={() => setBefore(true)} className="k-ready-words mb-6 self-start">
              Messages From Before
            </button>
          ) : null}
          <BuddyTalk
            place="any"
            hello={hello}
            from={from}
            before={before}
            onNight
            sticky=""
            action={
              lock ? (
                <ButtonLink href={`/step/${lock.skillId}`} variant={care ? "quiet" : "gold"} size="xl" className="mt-3 w-full sm:mt-6 sm:w-auto">
                  Go to My Check
                </ButtonLink>
              ) : null
            }
          />
        </div>
      </div>
    </section>
  );
}

const WHY_NOT: Record<Exclude<BuddyNow, "with">, { title: string; line: string }> = {
  "not-met": { title: "Krama Buddy Comes After Your Check", line: "Finish your check first. Then the Buddy says hello." },
  "parent-off": { title: "Krama Buddy Is Off", line: "Lessons, practice, hints and checks all work without it. A parent can turn it on in the account." },
  "krama-off": { title: "Krama Buddy Is Off", line: "Krama has turned the Buddy off for now. Lessons, practice, hints and checks all work without it. If something is wrong, you can still talk to a person." },
};

/** What this address says while the Buddy is off, and the only way to the
 *  messages from before: to read, never to write. They hold Maths help, so an
 *  open check closes them like everything else that helps. */
function WithoutBuddy() {
  const { buddyNow, chat, lock } = useHome();
  const words = WHY_NOT[buddyNow === "with" ? "parent-off" : buddyNow];
  return (
    <section className="k-night k-under-top k-talking">
      <div className="k-row">
        <div className="on-ink k-away">
          <h1 className="k-away-title">{words.title}</h1>
          <p className="k-lead k-night-soft mt-5 max-w-[32em]">{words.line}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {lock ? <ButtonLink href={`/step/${lock.skillId}`} variant="gold" size="xl" className="w-full sm:w-auto">Go to My Check</ButtonLink> : <ButtonLink href="/today" variant="gold" size="xl" className="w-full sm:w-auto">Back to Today</ButtonLink>}
            <ButtonLink href="/talk-to-someone" variant="quiet" size="xl" className="w-full sm:w-auto">{TALK_TO_SOMEONE.title}</ButtonLink>
          </div>
          {chat.length ? (
            <section aria-labelledby="old" className="mt-14 border-t border-white/20 pt-8">
              <h2 id="old" className="k-h3">Messages From Before</h2>
              <p className="k-night-soft mb-7 mt-2 leading-relaxed">
                {lock ? "These have help with your work in them, so they open again after your last answer." : "Kept to read. They are deleted when this account is deleted."}
              </p>
              {lock ? null : <OldMessages />}
            </section>
          ) : null}
        </div>
      </div>
    </section>
  );
}
