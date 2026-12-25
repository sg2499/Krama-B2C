"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Field, PasswordField } from "@/components/ui/Field";
import { ask } from "@/lib/desk/ask";
import type { Me, Square } from "@/lib/desk/staff";
import { AddToPhone, KeepTheseCodes, Outside, Refused, useSending } from "./Parts";

export const PASSWORD_HINT = "12 letters or more. Four or five words that don’t go together are easy to remember and hard to guess.";

/** With a start code: a password, then a phone, then ten back-up codes. Until
 *  the phone has answered, nothing is saved and the start code still works. */
export function FirstTime() {
  const [name, setName] = useState("");
  const [startCode, setStartCode] = useState("");
  const [password, setPassword] = useState("");
  const [square, setSquare] = useState<Square | null>(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const { busy, refusal, send } = useSending();
  const router = useRouter();

  if (codes)
    return (
      <Outside title="Keep Your Back-Up Codes" line="You are signed in, and your phone is set up.">
        <KeepTheseCodes codes={codes} action="I Have Kept Them" onKept={() => router.replace("/desk")} />
      </Outside>
    );

  if (square)
    return (
      <Outside title="Add It to Your Phone" line="Signing in always takes a code from your phone as well as your password.">
        <AddToPhone
          square={square}
          code={code}
          setCode={setCode}
          busy={busy}
          refusal={refusal}
          onCode={async (typed) => {
            const answer = await send(() => ask<{ me: Me; backUpCodes: string[] }>("POST", "/api/staff/start/finish", { ticket: square.ticket, code: typed }));
            if (!answer) return;
            setCode("");
            if (answer.ok) setCodes(answer.data.backUpCodes);
            else if (answer.refusal.code === "START_AGAIN") setSquare(null);
          }}
        />
      </Outside>
    );

  return (
    <Outside title="Use Your Start Code" line="An Owner made it for you. It works once, for 24 hours. You choose your own password here, and nobody else ever sees it.">
      <form
        noValidate
        className="grid gap-5"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim() || !startCode.trim() || !password) return;
          const answer = await send(() => ask<Square>("POST", "/api/staff/start", { signInName: name, startCode, password }));
          if (answer?.ok) setSquare(answer.data);
        }}
      >
        <Field label="Sign-In Name" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={100} value={name} onChange={setName} />
        <Field label="Start Code" hint="Five groups of four, like ABCD-EFGH-JKMN-PQRS-TUVW." autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} maxLength={60} value={startCode} onChange={setStartCode} />
        <PasswordField label="Choose a Password" hint={PASSWORD_HINT} autoComplete="new-password" maxLength={1000} value={password} onChange={setPassword} />
        <Refused refusal={refusal} />
        <Button type="submit" size="lg" loading={busy} disabled={!name.trim() || !startCode.trim() || !password} className="w-full sm:w-fit">Next</Button>
      </form>
      <div className="mt-7 border-t border-ink-200 pt-4 leading-relaxed text-content-muted">
        <p>Set up already?</p>
        <Link href="/desk" className="inline-flex min-h-11 items-center font-semibold text-content-brand underline underline-offset-4">Sign In</Link>
      </div>
    </Outside>
  );
}
