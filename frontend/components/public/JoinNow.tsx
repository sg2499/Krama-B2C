"use client";

import { ButtonLink } from "@/components/ui/Button";
import { CHILD } from "@/lib/sample/family";
import { useKept } from "./useKept";

/** Until the five steps are built, the outline goes on from their last one. */
export function JoinNow() {
  const { met } = useKept();
  return (
    <div className="mt-10">
      <p className="leading-relaxed text-content-muted">
        {met ? `${CHILD.firstName}, our invented child, has already joined in this browser.` : `To go on now, meet the Buddy as ${CHILD.firstName}, our invented child.`}
      </p>
      <ButtonLink href={met ? "/today" : "/welcome"} variant="accent" size="lg" className="mt-4 w-full sm:w-auto">
        {met ? `Open ${CHILD.firstName}’s Krama` : `Go On as ${CHILD.firstName}`}
      </ButtonLink>
    </div>
  );
}
