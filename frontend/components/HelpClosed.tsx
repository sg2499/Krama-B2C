"use client";

import { BuddySays } from "@/components/buddy/BuddySays";
import { useLine } from "@/components/buddy/useLine";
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
    <div className="mx-auto max-w-xl py-6 sm:py-12">
      <h1 className="font-display text-display-md font-semibold">This Is Closed for Now</h1>
      <BuddySays mood="waiting" className="mt-6">
        {line}
      </BuddySays>
      <ButtonLink href={`/step/${lock.skillId}`} variant="accent" size="lg" className="mt-6">
        Go to My Check
      </ButtonLink>
    </div>
  );
}
