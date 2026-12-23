"use client";

import { Button, ButtonLink } from "@/components/ui/Button";

export default function PublicError({ reset }: { error: Error; reset: () => void }) {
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
