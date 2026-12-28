"use client";

import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, PasswordField } from "@/components/ui/Field";
import { HELP_AFTER, NOT_TOGETHER, signsIn } from "@/lib/join";
import { CHILD } from "@/lib/sample/family";
import { SAMPLE_SIGN_IN } from "@/lib/sample/joining";
import { useKept } from "../useKept";
import { SignInStage } from "./SignInStage";
import { Heading, OutlineNote, TextLink, useMove } from "./Step";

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
      <SignInStage foot={<>Parents: a brother or sister needs their own account. <TextLink href="/join">Set Up Another Child</TextLink></>}>
        <Heading card>{CHILD.firstName} Is Signed In Here</Heading>
        <p className="mt-2 leading-relaxed text-content-muted">There is nothing to type. Your place is saved.</p>
        <ButtonLink href="/today" size="xl" fullWidth className="mt-7">Open {CHILD.firstName}’s Krama</ButtonLink>
      </SignInStage>
    );

  const typing = (set: (value: string) => void) => (value: string) => {
    setTold(false);
    set(value);
  };
  return (
    <SignInStage
      foot={
        <>
          <span className="block">For parents: <TextLink href="/forgotten-password">Forgotten Password</TextLink></span>
          <span className="block">New here? <TextLink href="/join">Set Up Your Child’s Account</TextLink></span>
        </>
      }
    >
      <Heading card>Sign In</Heading>
      <p className="mt-1.5 leading-relaxed text-content-muted">Type the name and password your parent chose for you.</p>
      <OutlineNote className="mt-4">
        one sample opens Krama Home, and it is already filled in: <strong className="font-semibold">{SAMPLE_SIGN_IN.name}</strong> with <strong className="font-semibold">{SAMPLE_SIGN_IN.password}</strong>.
      </OutlineNote>
      <form
        noValidate
        className="mt-5 grid gap-4"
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
        <Button type="submit" size="xl" fullWidth className="mt-1">Sign In</Button>
      </form>
    </SignInStage>
  );
}
