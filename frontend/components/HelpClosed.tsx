"use client";

import { usePathname } from "next/navigation";
import { Says } from "@/components/buddy/Says";
import { useLine } from "@/components/buddy/useLine";
import { ChapterBand } from "@/components/learn/ChapterBand";
import { ButtonLink } from "@/components/ui/Button";
import { isWhole } from "@/lib/places";
import { TITLES } from "@/lib/sample/course";
import { useHome } from "@/lib/store";

/** Stands in for any page that helps while a check is open: lessons, Recovery
 *  Sessions and Proof Pages. A page that fills the window has it on the night. */
export function HelpClosed({ children }: { children: React.ReactNode }) {
  const { lock, today } = useHome();
  const path = usePathname();
  const line = useLine(lock ? "closed" : null, `closed:${today}`, { title: lock ? TITLES[lock.skillId]! : "" });
  if (!lock) return <>{children}</>;
  if (isWhole(path))
    return (
      <ChapterBand title="This Is Closed for Now">
        <Says mood="waiting">{line}</Says>
        <ButtonLink href={`/step/${lock.skillId}`} size="xl" fullWidth className="mt-5">
          Go to My Check
        </ButtonLink>
      </ChapterBand>
    );
  return (
    <div className="mx-auto max-w-xl py-6 sm:py-12">
      <h1 className="font-display text-display-md font-semibold">This Is Closed for Now</h1>
      <Says mood="waiting" className="mt-6">
        {line}
      </Says>
      <ButtonLink href={`/step/${lock.skillId}`} variant="accent" size="lg" className="mt-6">
        Go to My Check
      </ButtonLink>
    </div>
  );
}
