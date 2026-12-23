"use client";

import { BuddyFace } from "@/components/brand/Buddy";
import { Button } from "@/components/ui/Button";

export default function PageError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center px-6">
      <BuddyFace mood="thinking" className="h-20 w-20" />
      <h1 className="mt-5 font-display text-display-md font-semibold">This Page Didn’t Open Properly</h1>
      <p className="mt-2 leading-relaxed text-content-muted">Your answers are safe. Try the page once more.</p>
      <Button size="lg" className="mt-6" onClick={reset}>Try Again</Button>
    </main>
  );
}
