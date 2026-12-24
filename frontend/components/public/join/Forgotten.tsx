"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, PasswordField, useProblems } from "@/components/ui/Field";
import { passwordProblem } from "@/lib/join";
import { CHILD } from "@/lib/sample/family";
import { SAMPLE_NEW_PASSWORD, SAMPLE_PARENT, SAMPLE_SIGN_IN } from "@/lib/sample/joining";
import { PASSWORD_HINT } from "./ChildSignIn";
import { CodeBoxes } from "./CodeBoxes";
import { Heading, Lead, Narrow, OutlineNote, TextLink, useMove } from "./Step";

/** How far a parent has come: asked for a code, typed it, chosen a password. */
type Way = { who: string; asked: boolean; proved: boolean; done: boolean };
const HOME = "/forgotten-password";
const Context = createContext<{ way: Way; go: (way: Partial<Way>) => void } | null>(null);

export function ForgottenProvider({ children }: { children: React.ReactNode }) {
  const [way, setWay] = useState<Way>({ who: SAMPLE_SIGN_IN.name, asked: false, proved: false, done: false });
  return <Context.Provider value={{ way, go: (next) => setWay((w) => ({ ...w, ...next })) }}>{children}</Context.Provider>;
}

/** Nobody arrives at a later page without the one before it. */
function useWay(needs?: keyof Way) {
  const shared = useContext(Context)!;
  const router = useRouter();
  const open = !needs || Boolean(shared.way[needs]);
  useEffect(() => {
    if (!open) router.replace(HOME);
  }, [open, router]);
  return { ...shared, open };
}

export function ForgottenWho() {
  const { way, go } = useWay();
  const move = useMove();
  const { form, problems, clear, check } = useProblems<"who">();
  return (
    <Narrow>
      <Heading>Forgotten Password</Heading>
      <Lead>For parents. We send a code to your email, and then you choose a new password for your child.</Lead>
      <form
        ref={form}
        noValidate
        className="mt-8 grid gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!check({ who: way.who.trim() ? null : "Please write the sign-in name or your email." })) return;
          go({ asked: true, proved: false, done: false });
          move(`${HOME}/code`);
        }}
      >
        <Field
          label="Child’s Sign-In Name or Your Email"
          hint="Your email is enough if the sign-in name is forgotten too."
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={way.who}
          onChange={(who) => {
            clear("who");
            go({ who, asked: false, proved: false });
          }}
          problem={problems.who}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg" variant="accent" className="w-full sm:w-auto">Send Me a Code</Button>
          <ButtonLink href="/sign-in" variant="ghost" size="lg" className="w-full sm:w-auto">Back to Sign In</ButtonLink>
        </div>
      </form>
    </Narrow>
  );
}

export function ForgottenCode() {
  const { way, go, open } = useWay("asked");
  const move = useMove();
  if (!open) return <Narrow>{null}</Narrow>;
  return (
    <Narrow>
      <Heading>Check Your Email</Heading>
      {/* The same words whether we know the name or not. */}
      <Lead>If “{way.who.trim()}” is with us, a code is on its way to the parent’s email. It works once, for 10 minutes.</Lead>
      <CodeBoxes
        onRight={() => {
          go({ proved: true });
          move(`${HOME}/new`);
        }}
      />
      <p className="mt-6 text-content-muted">
        Nothing arrived? Look in the spam folder, or <TextLink href={HOME}>Check the Spelling</TextLink>
      </p>
    </Narrow>
  );
}

export function ForgottenNew() {
  const { go, open } = useWay("proved");
  const move = useMove();
  const { form, problems, clear, check } = useProblems<"password">();
  const [password, setPassword] = useState<string>(SAMPLE_NEW_PASSWORD);
  if (!open) return <Narrow>{null}</Narrow>;
  return (
    <Narrow>
      <Heading>A New Password for {CHILD.firstName}</Heading>
      <Lead>The sign-in name stays the same: <strong className="font-semibold text-content">{SAMPLE_SIGN_IN.name}</strong>.</Lead>
      <OutlineNote className="mt-6">the box is filled in already, so you can walk straight through. Please don’t type a real password.</OutlineNote>
      <form
        ref={form}
        noValidate
        className="mt-8 grid gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!check({ password: passwordProblem(password, { childName: CHILD.firstName, signInName: SAMPLE_SIGN_IN.name, mobile: SAMPLE_PARENT.mobile }) })) return;
          go({ done: true });
          move(`${HOME}/done`);
        }}
      >
        <PasswordField
          label="New Password"
          hint={PASSWORD_HINT}
          autoComplete="new-password"
          value={password}
          onChange={(value) => {
            clear("password");
            setPassword(value);
          }}
          problem={problems.password}
        />
        <Button type="submit" size="lg" variant="accent" className="w-full sm:w-fit">Save the New Password</Button>
      </form>
    </Narrow>
  );
}

export function ForgottenDone() {
  const { open } = useWay("done");
  if (!open) return <Narrow>{null}</Narrow>;
  return (
    <Narrow>
      <Heading>The New Password Is Set</Heading>
      <Lead>The old one has stopped working, and {CHILD.firstName} has been signed out everywhere else. Write the new one down for your child.</Lead>
      <OutlineNote className="mt-6">nothing was changed. The sample password, <strong className="font-semibold">{SAMPLE_SIGN_IN.password}</strong>, still works.</OutlineNote>
      <ButtonLink href="/sign-in" variant="accent" size="lg" className="mt-8 w-full sm:w-auto">Go to Sign In</ButtonLink>
    </Narrow>
  );
}
