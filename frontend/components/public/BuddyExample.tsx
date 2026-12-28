"use client";

import Image from "next/image";
import { useState } from "react";
import buddy from "@/assets/look/buddy.webp";
import { BUDDY_EXAMPLE } from "@/lib/publicPages";
import { cn } from "@/lib/utils";

const LANGUAGES = [
  { id: "english", label: "English" },
  { id: "hinglish", label: "Hinglish" },
] as const;

/** One exchange with the Buddy, in either language. The words are the Buddy's
 *  own, and a test holds the two together. */
export function BuddyExample({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<keyof typeof BUDDY_EXAMPLE>("english");
  const said = BUDDY_EXAMPLE[language];
  return (
    <>
      <div className="k-words">
        {children}
        <div role="group" aria-label="The Buddy’s Language" className="mt-8 flex w-fit rounded-[14px] border border-white/25 p-1">
          {LANGUAGES.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={language === id} onClick={() => setLanguage(id)} className={cn("h-11 rounded-[10px] px-5 font-semibold transition-colors", language === id ? "bg-white text-brand-950" : "hover:bg-white/10")}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="k-thing k-talk">
        <Image src={buddy} alt="Krama Buddy, a small gold cube with a friendly face" unoptimized className="h-auto w-[148px] md:w-full" />
        <div aria-live="polite" className="grid gap-4 text-lg leading-normal">
          <p className="justify-self-end rounded-[22px] rounded-br-md border border-saffron-400/60 bg-saffron-400/15 px-6 py-5 text-[#ffe7b3]">
            <span className="sr-only">A child says: </span>
            {said.child}
          </p>
          <p className="flex min-h-24 items-center rounded-[22px] rounded-bl-md border border-white/20 bg-white/10 px-6 py-5">
            <span><span className="sr-only">The Buddy says: </span>{said.buddy}</span>
          </p>
        </div>
      </div>
    </>
  );
}
