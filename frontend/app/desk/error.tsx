"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Outside } from "@/components/desk/Parts";
import { DESK_PAGES } from "@/lib/desk/pages";
import { tellKrama } from "@/lib/faults";

export default function DeskDoorError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => tellKrama(error, DESK_PAGES), [error]);
  return (
    <Outside title="This Page Didn’t Open" line="The fault was reported to Krama’s own server. If you were using a start code, you can use it again unless your back-up codes were shown.">
      <div className="flex flex-wrap gap-3">
        <Button size="xl" onClick={reset}>Try Again</Button>
        <ButtonLink href="/desk" size="xl" variant="secondary">Open Krama Control</ButtonLink>
      </div>
    </Outside>
  );
}
