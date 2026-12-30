"use client";

import { Button, ButtonLink } from "@/components/ui/Button";
import { confirmEmail, isConfirmed, stepHref } from "@/lib/join";
import { CodeBoxes } from "./CodeBoxes";
import { useJoin } from "./JoinProvider";
import { BACK, Step, TextLink, useMove } from "./Step";

export function Confirm() {
  const { j, change } = useJoin();
  const move = useMove();
  const done = isConfirmed(j);
  const email = <strong className="font-semibold">{j.codeSentTo}</strong>;
  return (
    <Step
      step="confirm"
      title={done ? "Your Email Is Confirmed" : "Check Your Email"}
      lead={done ? "Nothing more to do here." : "This makes sure that codes reach you, and nobody else."}
      foot={done ? null : <p>Not your address? <TextLink href="/join">Change the Email</TextLink></p>}
    >
      {done ? (
        <>
          <p className="text-lg leading-relaxed">We can write to you at {email}.</p>
          <div className="k-go pt-6">
            <Button size="xl" onClick={() => move(stepHref("your-say"))}>Go On</Button>
            <ButtonLink href="/join" variant="tinted" size="xl" className={BACK}>Change the Email</ButtonLink>
          </div>
        </>
      ) : (
        <>
          <p className="text-lg leading-relaxed">We sent a code to {email}. It works once, for 10 minutes.</p>
          <CodeBoxes
            onRight={() => {
              change(confirmEmail);
              move(stepHref("your-say"));
            }}
          />
        </>
      )}
    </Step>
  );
}
