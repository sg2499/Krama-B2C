"use client";

import { ButtonLink, type ButtonSize } from "@/components/ui/Button";
import { CHILD } from "@/lib/sample/family";
import { cn } from "@/lib/utils";
import { useKept } from "./useKept";

/** The way in. A family that has joined on this browser sees one button to the
 *  child's own screens. It never opens by itself, so a parent can read on. */
export function StartButtons({ withTry = true, size = "lg", className }: { withTry?: boolean; size?: ButtonSize; className?: string }) {
  const { met } = useKept();
  const wide = size === "lg" ? "w-full sm:w-auto" : undefined;
  return (
    <div className={cn("flex flex-wrap gap-3", className)}>
      {met ? (
        <ButtonLink href="/today" variant="accent" size={size} className={wide}>
          Open {CHILD.firstName}’s Krama
        </ButtonLink>
      ) : (
        <>
          {withTry ? (
            <ButtonLink href="/try" variant="accent" size={size} className={wide}>
              Try One Skill
            </ButtonLink>
          ) : null}
          <ButtonLink href="/join" variant={withTry ? "secondary" : "accent"} size={size} className={wide}>
            Set Up Your Child’s Account
          </ButtonLink>
        </>
      )}
    </div>
  );
}

/** Goes with the Try One Skill button, and leaves with it once a child has joined. */
export function TryNote({ className }: { className?: string }) {
  const { met } = useKept();
  return met ? null : <p className={className}>Trying a skill needs no sign-up, and nothing is kept.</p>;
}
