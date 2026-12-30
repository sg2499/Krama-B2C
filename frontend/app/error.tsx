"use client";

import { useEffect } from "react";
import { LogoMark } from "@/components/brand/Logo";
import { Button } from "@/components/ui/Button";
import { PAGES, tellKrama } from "@/lib/faults";

export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => tellKrama(error, PAGES), [error]);
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col items-start justify-center px-6">
      <LogoMark className="h-16 w-16" />
      <h1 className="mt-5 font-display text-display-md font-semibold">This Page Didn’t Open Properly</h1>
      <p className="mt-2 leading-relaxed text-content-muted">Your answers are safe. Try the page once more.</p>
      <Button size="lg" className="mt-6" onClick={reset}>Try Again</Button>
    </main>
  );
}
