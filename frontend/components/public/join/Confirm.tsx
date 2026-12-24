"use client";

import { Button, ButtonLink } from "@/components/ui/Button";
import { confirmEmail, isConfirmed, stepHref } from "@/lib/join";
import { CodeBoxes } from "./CodeBoxes";
import { useJoin } from "./JoinProvider";
import { Step, TextLink, useMove } from "./Step";

export function Confirm() {
  const { j, change } = useJoin();
  const move = useMove();
  const done = isConfirmed(j);
  const email = <strong className="break-words font-semibold text-content">{j.codeSentTo}</strong>;
  return (
    <Step step="confirm" title={done ? "Your Email Is Confirmed" : "Check Your Email"} lead={done ? "Nothing more to do here." : "This makes sure that codes reach you, and nobody else."}>
      {done ? (
        <>
          <p className="mt-6 leading-relaxed">We can write to you at {email}.</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button size="lg" variant="accent" onClick={() => move(stepHref("your-say"))}>Go On</Button>
            <ButtonLink href="/join" variant="ghost" size="lg">Change the Email</ButtonLink>
          </div>
        </>
      ) : (
        <>
          <p className="mt-6 leading-relaxed text-content-muted">We sent a code to {email}. It works once, for 10 minutes.</p>
          <CodeBoxes
            onRight={() => {
              change(confirmEmail);
              move(stepHref("your-say"));
            }}
          />
          <p className="mt-6 text-content-muted">
            Not your address? <TextLink href="/join">Change the Email</TextLink>
          </p>
        </>
      )}
    </Step>
  );
}
