"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { DESK_PAGES } from "@/lib/desk/pages";
import { tellKrama } from "@/lib/faults";

export default function DeskError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => tellKrama(error, DESK_PAGES), [error]);
  return (
    <div>
      <h1 className="font-display text-display-md font-semibold">This Page Didn’t Open</h1>
      <p className="mt-2 max-w-prose leading-relaxed text-content-muted">The fault was reported to Krama’s own server. If you were changing something, look whether it was done before you try again.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button onClick={reset}>Try Again</Button>
        <ButtonLink href="/desk/your-sign-in" variant="secondary">Open Your Sign-In</ButtonLink>
      </div>
    </div>
  );
}
