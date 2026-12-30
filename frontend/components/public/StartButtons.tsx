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

/** The way in on a night page. `other` is the quieter button beside it, and it
 *  leaves once a child has joined on this browser. */
export function WayIn({ other, className }: { other?: { href: string; label: string }; className?: string }) {
  const { met } = useKept();
  return (
    <div className={cn("grid gap-3 md:flex md:flex-wrap md:gap-4", className)}>
      <ButtonLink href={met ? "/today" : "/join"} variant="gold" size="xl">
        {met ? `Open ${CHILD.firstName}’s Krama` : "Set Up Your Child’s Account"}
      </ButtonLink>
      {met || !other ? null : <ButtonLink href={other.href} variant="quiet" size="xl" className="border-white/32 bg-brand-950/60 md:bg-white/5">{other.label}</ButtonLink>}
    </div>
  );
}

/** The line that goes with it, for a family that is new and for one that isn't. */
export function StartLine({ className }: { className?: string }) {
  const { met } = useKept();
  return (
    <p className={className}>
      {met
        ? `${CHILD.firstName}’s place is saved. Open Krama Home and carry on from there.`
        : "Trying one takes about ten minutes, needs no sign-up, and nothing is kept. When you set up the account you choose the board and class, and see at once if they are open."}
    </p>
  );
}
