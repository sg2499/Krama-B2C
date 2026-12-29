"use client";

import { BuddyFace } from "@/components/brand/Buddy";
import { BuddyTalk, OldMessages } from "@/components/buddy/BuddyTalk";
import { useLine } from "@/components/buddy/useLine";
import { PageTitle } from "@/components/shell/ChildShell";
import { ButtonLink } from "@/components/ui/Button";
import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { TALK_TO_SOMEONE } from "@/lib/plain";
import { CHILD } from "@/lib/sample/family";
import { useHome } from "@/lib/store";
import type { BuddyNow } from "@/lib/talk";
import type { Language } from "@/lib/types";

export default function BuddyPage() {
  const { withBuddy } = useHome();
  return withBuddy ? <WithBuddy /> : <WithoutBuddy />;
}

function WithBuddy() {
  const { language, setLanguage, lock, mode, today } = useHome();
  const hello = useLine(mode === "check" ? "hello-check" : mode === "start" ? "hello-start" : "hello-any", `buddy:${today}:${mode}`, { name: CHILD.firstName });
  return (
    <div className="mx-auto flex max-w-3xl flex-col">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="flex items-center gap-3">
          <BuddyFace mood={lock ? "waiting" : "ready"} className="h-14 w-14" />
          <div>
            <h1 className="font-display text-display-sm font-semibold sm:text-display-md">Krama Buddy</h1>
            <p className="text-sm text-content-muted">An AI, with you at every step. Your parents can read this.</p>
          </div>
        </div>
        <ChoiceChips<Language>
          legend="Language the Buddy uses"
          hideLegend
          name="language"
          options={[
            { value: "english", label: "English" },
            { value: "hinglish", label: "Hinglish" },
          ]}
          selected={[language]}
          onToggle={setLanguage}
        />
      </div>
      <BuddyTalk
        place="any"
        hello={hello}
        sticky="bottom-[3.9rem] -mx-4 bg-canvas px-4 pb-3 md:bottom-0 md:mx-0 md:px-0 md:pb-6"
        action={
          lock ? (
            <ButtonLink href={`/step/${lock.skillId}`} variant="accent" className="ml-15 mt-3 sm:ml-17">
              Go to My Check
            </ButtonLink>
          ) : null
        }
      />
    </div>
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
    <div className="mx-auto max-w-2xl">
      <PageTitle title={words.title}>{words.line}</PageTitle>
      <div className="flex flex-wrap gap-3">
        {lock ? <ButtonLink href={`/step/${lock.skillId}`} variant="accent" size="lg" className="w-full sm:w-auto">Go to My Check</ButtonLink> : <ButtonLink href="/today" variant="accent" size="lg" className="w-full sm:w-auto">Back to Today</ButtonLink>}
        <ButtonLink href="/talk-to-someone" variant="secondary" size="lg" className="w-full sm:w-auto">{TALK_TO_SOMEONE.title}</ButtonLink>
      </div>
      {chat.length ? (
        <section aria-labelledby="old" className="mt-12 border-t border-line-strong pt-6">
          <h2 id="old" className="font-display text-display-sm font-semibold">Messages From Before</h2>
          <p className="mb-6 mt-2 leading-relaxed text-content-muted">
            {lock ? "These have help with your work in them, so they open again after your last answer." : "Kept to read. They are deleted when this account is deleted."}
          </p>
          {lock ? null : <OldMessages />}
        </section>
      ) : null}
    </div>
  );
}
