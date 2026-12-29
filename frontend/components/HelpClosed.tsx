"use client";

import { Says } from "@/components/buddy/Says";
import { useLine } from "@/components/buddy/useLine";
import { ChapterBand } from "@/components/learn/ChapterBand";
import { ButtonLink } from "@/components/ui/Button";
import { TITLES } from "@/lib/sample/course";
import { useHome } from "@/lib/store";

/** Stands in for any page that helps while a check is open: lessons, Recovery
 *  Sessions and Proof Pages. */
export function HelpClosed({ children }: { children: React.ReactNode }) {
  const { lock, today } = useHome();
  const line = useLine(lock ? "closed" : null, `closed:${today}`, { title: lock ? TITLES[lock.skillId]! : "" });
  if (!lock) return <>{children}</>;
  return (
    <ChapterBand title="This Is Closed for Now">
      <Says mood="waiting">{line}</Says>
      <ButtonLink href={`/step/${lock.skillId}`} size="xl" fullWidth className="mt-5">
        Go to My Check
      </ButtonLink>
    </ChapterBand>
  );
}
