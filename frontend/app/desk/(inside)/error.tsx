"use client";

import { useEffect } from "react";
import { Alone } from "@/components/control/Look";
import { Button, ButtonLink } from "@/components/ui/Button";
import { DESK_PAGES } from "@/lib/desk/pages";
import { tellKrama } from "@/lib/faults";

export default function DeskError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => tellKrama(error, DESK_PAGES), [error]);
  return (
    <Alone
      title="This Page Didn’t Open"
      ways={
        <>
          <Button onClick={reset} size="xl" variant="gold">Try Again</Button>
          <ButtonLink href="/desk/your-sign-in" size="xl" variant="quiet">Open Your Sign-In</ButtonLink>
        </>
      }
    >
      The fault was reported to Krama’s own server. If you were changing something, look whether it was done before you try again.
    </Alone>
  );
}
