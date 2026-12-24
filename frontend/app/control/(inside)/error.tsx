"use client";

import { Button, ButtonLink } from "@/components/ui/Button";

export default function ControlError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div>
      <h1 className="font-display text-display-md font-semibold">This Control Page Didn’t Open</h1>
      <p className="mt-2 max-w-prose leading-relaxed text-content-muted">Nothing was changed. Change History shows everything that was recorded.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button onClick={reset}>Try Again</Button>
        <ButtonLink href="/control/history" variant="secondary">Open Change History</ButtonLink>
      </div>
    </div>
  );
}
