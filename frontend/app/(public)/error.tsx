"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { PAGES, tellKrama } from "@/lib/faults";

export default function PublicError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => tellKrama(error, PAGES), [error]);
  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
      <h1 className="font-display text-display-md font-semibold">This Page Didn’t Open Properly</h1>
      <p className="mt-3 text-lg leading-relaxed text-content-muted">Nothing on your side is wrong. Try the page once more.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button size="lg" onClick={reset}>Try Again</Button>
        <ButtonLink size="lg" variant="secondary" href="/">Go to the Home Page</ButtonLink>
      </div>
    </div>
  );
}
