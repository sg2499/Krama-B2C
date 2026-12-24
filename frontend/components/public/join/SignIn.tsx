"use client";

import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, PasswordField } from "@/components/ui/Field";
import { HELP_AFTER, NOT_TOGETHER, signsIn } from "@/lib/join";
import { CHILD } from "@/lib/sample/family";
import { SAMPLE_SIGN_IN } from "@/lib/sample/joining";
import { useKept } from "../useKept";
import { Heading, Lead, Narrow, OutlineNote, TextLink, useMove } from "./Step";

/** For the child, so the words are for a child. */
export function SignIn() {
  const { met } = useKept();
  const move = useMove();
  const [name, setName] = useState<string>(SAMPLE_SIGN_IN.name);
  const [password, setPassword] = useState<string>(SAMPLE_SIGN_IN.password);
  const [wrong, setWrong] = useState(0);
  const [told, setTold] = useState(false);

  if (met)
    return (
      <Narrow>
        <Heading>{CHILD.firstName} Is Signed In Here</Heading>
        <Lead>There is nothing to type. Your place is saved.</Lead>
        <ButtonLink href="/today" variant="accent" size="lg" className="mt-8 w-full sm:w-auto">Open {CHILD.firstName}’s Krama</ButtonLink>
        <p className="mt-6 text-content-muted">Parents: a brother or sister needs their own account. <TextLink href="/join">Set Up Another Child</TextLink></p>
      </Narrow>
    );

  const typing = (set: (value: string) => void) => (value: string) => {
    setTold(false);
    set(value);
  };
  return (
    <Narrow>
      <Heading>Sign In</Heading>
      <Lead>Type the name and password your parent chose for you.</Lead>
      <OutlineNote className="mt-6">
        one sample opens Krama Home, and it is already filled in: <strong className="font-semibold">{SAMPLE_SIGN_IN.name}</strong> with <strong className="font-semibold">{SAMPLE_SIGN_IN.password}</strong>.
      </OutlineNote>
      <form
        noValidate
        className="mt-8 grid gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (signsIn(name, password)) return move("/welcome");
          setWrong(wrong + 1);
          setTold(true);
        }}
      >
        <Field label="Sign-In Name" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={name} onChange={typing(setName)} />
        <PasswordField label="Password" autoComplete="current-password" value={password} onChange={typing(setPassword)} />
        <div role="alert" className="empty:hidden">
          {told ? (
            <p className="rounded-2xl border border-coral-200 bg-coral-50 px-4 py-3 font-semibold leading-relaxed text-coral-800">
              {NOT_TOGETHER}
              {wrong >= HELP_AFTER ? " Still not working? Ask your parent to choose a new password." : null}
            </p>
          ) : null}
        </div>
        <Button type="submit" size="lg" variant="accent" className="w-full sm:w-fit">Sign In</Button>
      </form>
      <div className="mt-8 grid gap-1 border-t border-line-strong pt-5 text-content-muted">
        <p>For parents: <TextLink href="/forgotten-password">Forgotten Password</TextLink></p>
        <p>New here? <TextLink href="/join">Set Up Your Child’s Account</TextLink></p>
      </div>
    </Narrow>
  );
}
