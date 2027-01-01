"use client";

import { useEffect } from "react";
import { Plain } from "@/components/home/Plain";
import { Button } from "@/components/ui/Button";
import { tellKrama } from "@/lib/faults";
import { HOME_PAGES } from "@/lib/home/pages";

export default function HomeError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => tellKrama(error, HOME_PAGES), [error]);
  return (
    <Plain title="This Page Didn’t Open" line="It is not something you did. Try once more. If it stays like this, ask a grown-up to try later.">
      <Button variant="gold" size="xl" onClick={reset}>Try Again</Button>
    </Plain>
  );
}
