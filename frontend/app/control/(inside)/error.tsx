"use client";

import { useEffect } from "react";
import { Alone } from "@/components/control/Look";
import { Button, ButtonLink } from "@/components/ui/Button";
import { CONTROL_PAGES } from "@/lib/control/pages";
import { tellKrama } from "@/lib/faults";

export default function ControlError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => tellKrama(error, CONTROL_PAGES), [error]);
  return (
    <Alone
      title="This Control Page Didn’t Open"
      ways={
        <>
          <Button size="xl" variant="gold" onClick={reset}>Try Again</Button>
          <ButtonLink href="/control/history" size="xl" variant="quiet">Open Change History</ButtonLink>
        </>
      }
    >
      Nothing was changed. Change History shows everything that was recorded.
    </Alone>
  );
}
