"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Field, PasswordField } from "@/components/ui/Field";
import { ask } from "@/lib/desk/ask";
import type { Me } from "@/lib/desk/staff";
import { CodeBox, Outside, Refused, useSending } from "./Parts";

/** Two steps, in one place: the name and password, then a code. `why` is said
 *  when somebody was signed in and no longer is. */
export function SignIn({ why, onIn }: { why: string | null; onIn: (me: Me) => void }) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [ticket, setTicket] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [backUp, setBackUp] = useState(false);
  const { busy, refusal, setRefusal, send } = useSending();
  const again = useRef<HTMLFormElement>(null);

  const first = async () => {
    const answer = await send(() => ask<{ ticket: string }>("POST", "/api/staff/sign-in", { signInName: name, password }));
    if (answer?.ok) {
      setTicket(answer.data.ticket);
      setCode("");
    }
  };
  const second = async (typed: string) => {
    const answer = await send(() => ask<Me>("POST", "/api/staff/sign-in/code", { ticket, code: typed }));
    if (!answer) return;
    if (answer.ok) return onIn(answer.data);
    setCode("");
    if (answer.refusal.code === "START_AGAIN") setTicket(null);
    else again.current?.querySelector("input")?.focus();
  };

  if (ticket)
    return (
      <Outside title="Now the Code" line={<>The password for <strong className="font-semibold text-content">{name.trim().toLowerCase()}</strong> is right.</>}>
        <form
          ref={again}
          noValidate
          className="grid gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            void second(code);
          }}
        >
          <CodeBox
            value={code}
            onChange={setCode}
            onComplete={(typed) => void second(typed)}
            backUp={backUp}
            setBackUp={(yes) => {
              setBackUp(yes);
              setCode("");
              setRefusal(null);
            }}
            refused={refusal?.code === "CODE_WRONG" || refusal?.code === "CODE_USED"}
          />
          <Refused refusal={refusal} />
          <div className="flex flex-wrap gap-3">
            <Button type="submit" size="lg" loading={busy} disabled={code.trim().length < 6} className="w-full sm:w-fit">Sign In</Button>
            <Button
              variant="ghost"
              size="lg"
              onClick={() => {
                setTicket(null);
                setPassword("");
                setRefusal(null);
              }}
            >
              Use Another Name
            </Button>
          </div>
        </form>
        <NoPhone />
      </Outside>
    );

  return (
    <Outside title={why ? "Sign In Again" : "Sign In"} line={why ?? "For the people who run Krama Home, not for children or parents."}>
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() && password) void first();
        }}
      >
        <Field label="Sign-In Name" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={100} value={name} onChange={setName} />
        <PasswordField label="Password" autoComplete="current-password" maxLength={1000} value={password} onChange={setPassword} />
        <Refused refusal={refusal} />
        <Button type="submit" size="lg" loading={busy} disabled={!name.trim() || !password} className="w-full sm:w-fit">Next</Button>
      </form>
      <NoPhone />
    </Outside>
  );
}

function NoPhone() {
  return (
    <div className="mt-7 border-t border-ink-200 pt-4 leading-relaxed text-content-muted">
      <p>New here, or lost your phone or password? Ask an Owner for a start code.</p>
      <Link href="/desk/first-time" className="inline-flex min-h-11 items-center font-semibold text-content-brand underline underline-offset-4">Use a Start Code</Link>
    </div>
  );
}
