"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { PAGES, tellKrama } from "@/lib/faults";

/** On the night, whichever page it stands in for, so the top bar can be read. */
export default function PublicError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => tellKrama(error, PAGES), [error]);
  return (
    <div className="k-night k-under-top k-join">
      <div className="k-row">
        <div className="k-join-words">
          <h1 className="k-join-title">This Page Didn’t Open Properly</h1>
          <p className="k-lead k-night-soft k-join-lead">Nothing on your side is wrong. Try the page once more.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button size="xl" variant="gold" onClick={reset}>Try Again</Button>
            <ButtonLink size="xl" variant="quiet" href="/">Go to the Home Page</ButtonLink>
          </div>
        </div>
      </div>
    </div>
  );
}
