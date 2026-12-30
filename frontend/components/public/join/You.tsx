"use client";

import Link from "next/link";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, useProblems } from "@/components/ui/Field";
import { anotherChild, emailProblem, mobileProblem, nameProblem, sendCode, setParent, stepHref, type Parent } from "@/lib/join";
import { isOrAre, openNow } from "@/lib/openNow";
import { CHILD } from "@/lib/sample/family";
import { useKept } from "../useKept";
import { useJoin } from "./JoinProvider";
import { SignInStage } from "./SignInStage";
import { Heading, Lead, OutlineNote, Step, TextLink, useMove } from "./Step";

export function You() {
  const { met } = useKept();
  const { j, change, begunAgain, setBegunAgain } = useJoin();
  const move = useMove();
  const { form, problems, clear, check } = useProblems<keyof Parent>();
  const set = (key: keyof Parent) => (value: string) => {
    clear(key);
    change((s) => setParent(s, { [key]: value }));
  };

  if (met && !j.another && !j.codeSentTo)
    return (
      <SignInStage>
        <Heading>{CHILD.firstName} Has Already Joined</Heading>
        <Lead>{CHILD.firstName}’s account is open in this browser. Each child has an account of their own, so a brother or sister needs a new one.</Lead>
        <div className="mt-7 grid gap-3">
          <ButtonLink href="/today" size="xl" fullWidth>Open {CHILD.firstName}’s Krama</ButtonLink>
          <Button variant="tinted" size="xl" fullWidth onClick={() => change(anotherChild)}>Set Up Another Child</Button>
        </div>
      </SignInStage>
    );

  return (
    <Step
      step="you"
      title={j.another ? "Set Up Another Child" : "Set Up Your Child’s Account"}
      lead={`A parent or guardian fills this in, once, in five short steps. Then your child takes over. ${openNow()} ${isOrAre()} open now.`}
      foot={
        <>
          <p>
            We ask nothing about your child until you have agreed to it. What we do with these three is in the{" "}
            <Link href="/privacy" className="font-semibold text-content-brand underline underline-offset-4">Privacy Notice</Link>.
          </p>
          {j.another ? null : <p>Already joined? <TextLink href="/sign-in">Sign In</TextLink></p>}
          <OutlineNote>the boxes hold an invented parent, so you can walk straight through.</OutlineNote>
        </>
      }
    >
      {begunAgain ? (
        <p role="status" className="mb-5 rounded-2xl bg-surface-brand px-4 py-3 leading-relaxed">
          <strong className="font-semibold">We have begun again.</strong> The page was reloaded or closed, and nothing you typed was kept.
        </p>
      ) : null}
      <form
        ref={form}
        noValidate
        className="k-form"
        onSubmit={(e) => {
          e.preventDefault();
          const { name, email, mobile } = j.parent;
          if (!check({ name: nameProblem(name), email: emailProblem(email), mobile: mobileProblem(mobile) })) return;
          setBegunAgain(false);
          change(sendCode);
          move(stepHref("confirm"));
        }}
      >
        <Field tall label="Your Name" autoComplete="name" value={j.parent.name} onChange={set("name")} problem={problems.name} />
        <Field tall label="Your Email" hint="For codes, and the Sunday Page about your child’s week." type="email" inputMode="email" autoComplete="email" value={j.parent.email} onChange={set("email")} problem={problems.email} />
        <Field tall label="Your Mobile" hint="For codes by text message, once we can send them. We never make sales calls." type="tel" inputMode="tel" autoComplete="tel" value={j.parent.mobile} onChange={set("mobile")} problem={problems.mobile} />
        <div className="k-go">
          <Button type="submit" size="xl">Send Me a Code</Button>
        </div>
      </form>
    </Step>
  );
}
