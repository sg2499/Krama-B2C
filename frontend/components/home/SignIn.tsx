"use client";

import { useEffect, useRef, useState } from "react";
import { SignInStage } from "@/components/public/join/SignInStage";
import { TalkIcon, TalkWords } from "@/components/shell/TalkToSomeone";
import { Button } from "@/components/ui/Button";
import { Field, PasswordField } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Refused } from "@/components/ui/Refused";
import { useSending } from "@/components/ui/useSending";
import type { Me } from "@/lib/home/child";
import { ask } from "@/lib/home/ask";
import { TALK_TO_SOMEONE } from "@/lib/plain";
import { Top } from "./Top";

/** A white card in the night, with nothing of any child's on it. Talk to Someone
 *  opens over it, so a page that waits below is still there after. */
export function Stopped({ title, line, say, children }: { title: string; line: string; say?: readonly [string, string]; children: React.ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [talk, setTalk] = useState(false);
  useEffect(() => heading.current?.focus({ preventScroll: true }), [title]);
  return (
    <div className="k-night flex min-h-dvh flex-col">
      <Top />
      <main id="main" className="flex flex-1 flex-col">
        <SignInStage
          say={say}
          foot={
            <button type="button" onClick={() => setTalk(true)} className="inline-flex min-h-11 items-center gap-2 font-semibold text-content-brand underline underline-offset-4">
              <TalkIcon />
              {TALK_TO_SOMEONE.title}
            </button>
          }
        >
          <h1 ref={heading} tabIndex={-1} className="font-display text-[2.125rem] font-semibold leading-[1.1] tracking-[-0.02em] outline-hidden">{title}</h1>
          <p className="mb-6 mt-1.5 leading-relaxed text-content-muted">{line}</p>
          {children}
        </SignInStage>
      </main>
      <Modal open={talk} onClose={() => setTalk(false)} title={TALK_TO_SOMEONE.title} look="home">
        <TalkWords />
      </Modal>
    </div>
  );
}

/** For the child, so the words are for a child. `waits`: a page of theirs is below,
 *  just as they left it. */
export function SignIn({ why, waits, onIn }: { why: string | null; waits: boolean; onIn: (me: Me) => void }) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const { busy, refusal, setRefusal, send } = useSending();
  const typing = (set: (value: string) => void) => (value: string) => {
    setRefusal(null);
    set(value);
  };
  return (
    <Stopped title={why ? "Sign In Again" : "Sign In"} line={why ? `${why}${waits ? " Your page is just as you left it." : ""}` : "Type the name and password your parent chose for you."} say={waits ? ["Your page is", "waiting."] : undefined}>
      <form
        noValidate
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim() || !password) return;
          const answer = await send(() => ask<Me>(null, "POST", "/api/child/sign-in", { signInName: name, password }));
          if (answer?.ok) onIn(answer.data);
        }}
      >
        <Field label="Sign-In Name" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={100} value={name} onChange={typing(setName)} />
        <PasswordField label="Password" autoComplete="current-password" maxLength={1000} value={password} onChange={typing(setPassword)} />
        <Refused refusal={refusal} />
        <Button type="submit" size="xl" fullWidth loading={busy} disabled={!name.trim() || !password} className="mt-1">Sign In</Button>
      </form>
    </Stopped>
  );
}
