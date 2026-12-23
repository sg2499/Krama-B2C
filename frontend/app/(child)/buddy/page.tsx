"use client";

import { BuddyFace } from "@/components/brand/Buddy";
import { BuddyTalk } from "@/components/buddy/BuddyTalk";
import { useLine } from "@/components/buddy/useLine";
import { ButtonLink } from "@/components/ui/Button";
import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { CHILD } from "@/lib/sample/family";
import { useHome } from "@/lib/store";
import type { Language } from "@/lib/types";

export default function BuddyPage() {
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
