"use client";

import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, PasswordField, useProblems } from "@/components/ui/Field";
import { PASSWORD_LENGTH, passwordProblem, saveSignIn, signInNameProblem, stepHref } from "@/lib/join";
import { SAMPLE_SIGN_IN, SAMPLE_TAKEN } from "@/lib/sample/joining";
import { useJoin } from "./JoinProvider";
import { Step, useMove } from "./Step";

export const PASSWORD_HINT = `${PASSWORD_LENGTH} characters or more. Three short words your child can remember work well.`;

export function ChildSignIn() {
  const { j, change } = useJoin();
  const move = useMove();
  const { form, problems, clear, check } = useProblems<"name" | "password">();
  const [name, setName] = useState(j.signInName ?? (j.another ? "" : SAMPLE_SIGN_IN.name));
  // Kept by this page alone, and gone as soon as it closes.
  const [password, setPassword] = useState<string>(SAMPLE_SIGN_IN.password);
  const child = j.child.firstName.trim();
  return (
    <Step step="sign-in" title={`${child}’s Sign-In`} lead={`You choose both. ${child} types them to open Krama Home on any phone or computer.`}>
      <form
        ref={form}
        noValidate
        className="mt-8 grid gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          const taken = j.another ? [...SAMPLE_TAKEN, SAMPLE_SIGN_IN.name] : SAMPLE_TAKEN;
          const about = { childName: child, signInName: name, mobile: j.parent.mobile };
          if (!check({ name: signInNameProblem(name, taken), password: passwordProblem(password, about) })) return;
          change((s) => saveSignIn(s, name));
          move(stepHref("ready"));
        }}
      >
        <Field
          label="Sign-In Name"
          hint="Small letters, numbers and dots. Please leave out the surname."
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={name}
          onChange={(value) => {
            clear("name");
            setName(value);
          }}
          problem={problems.name}
        />
        <PasswordField
          label="Password"
          hint={PASSWORD_HINT}
          autoComplete="new-password"
          value={password}
          onChange={(value) => {
            clear("password");
            setPassword(value);
          }}
          problem={problems.password}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg" variant="accent" className="w-full sm:w-auto">Open the Account</Button>
          <ButtonLink href={stepHref("your-child")} variant="ghost" size="lg" className="w-full sm:w-auto">Back</ButtonLink>
        </div>
      </form>
    </Step>
  );
}
