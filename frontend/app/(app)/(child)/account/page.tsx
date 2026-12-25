"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PageTitle } from "@/components/shell/ChildShell";
import { TalkIcon } from "@/components/shell/TalkToSomeone";
import { Button } from "@/components/ui/Button";
import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { CodeInput } from "@/components/ui/CodeInput";
import { Modal } from "@/components/ui/Modal";
import { TALK_TO_SOMEONE } from "@/lib/plain";
import { CHILD, PARENT, SAMPLE_PARENT_CODE } from "@/lib/sample/family";
import { useHome } from "@/lib/store";
import type { Language } from "@/lib/types";
import { BuddySwitch } from "./BuddySwitch";

const PARENT_ACTIONS = [
  { id: "buddy", title: "Krama Buddy", line: "", after: "" },
  { id: "contact", title: "Change Parent Contact", line: "The email and mobile Krama writes to.", after: "Enter the new email or mobile. Krama sends a code to the new one before anything changes." },
  { id: "plan", title: "Plan and Payments", line: "Your plan, receipts, cancel and refund.", after: "Your plan, every receipt, and two buttons: Cancel and Ask for a Refund. No phone call is needed for either." },
  { id: "record", title: `Download ${CHILD.firstName}’s Record`, line: "Every answer, check and Proof Page, in one file.", after: "Krama prepares the file and sends the link to the parent’s email." },
  { id: "consent", title: "Withdraw Consent", line: "Krama stops using this account straight away.", after: "The account closes for practice at once. Nothing is deleted until you ask for that too." },
  { id: "delete", title: "Delete This Account", line: `Removes ${CHILD.firstName}’s account and everything in it.`, after: `Everything goes: answers, chats, Proof Pages and contact details. This can’t be undone, so Krama asks once more, by name.` },
] as const;

type Action = (typeof PARENT_ACTIONS)[number];

export default function Account() {
  const { language, setLanguage, buddy, buddyNow, withBuddy, chat } = useHome();
  const answer = buddy === "on" ? "Yes" : "No";
  const buddyLine =
    buddyNow === "krama-off"
      ? `Krama has turned the Buddy off for now. Your own answer is ${answer}, and it is kept. You can change it here for later.`
      : buddy === "on"
        ? `On. ${CHILD.firstName} can write to it. You can turn it off here.`
        : "Off. Everything else works without it. You can turn it on here.";
  const [action, setAction] = useState<Action | null>(null);
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title={`${CHILD.firstName}’s Account`}>
        {CHILD.board} {CHILD.className}
      </PageTitle>
      {withBuddy ? (
        <section className="mb-4 rounded-3xl border border-line bg-surface p-5 sm:p-6">
          <ChoiceChips<Language>
            legend="Language the Buddy Uses"
            name="account-language"
            options={[
              { value: "english", label: "English" },
              { value: "hinglish", label: "Hinglish" },
            ]}
            selected={[language]}
            onToggle={setLanguage}
          />
          <p className="mt-3 text-sm text-content-muted">Lessons and questions stay in English, as they are at school.</p>
        </section>
      ) : null}
      <Link href="/talk-to-someone" className="flex min-h-16 items-center gap-4 rounded-3xl border border-line bg-surface px-5 py-3 hover:bg-surface-brand">
        <TalkIcon className="text-content-brand" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{TALK_TO_SOMEONE.title}</span>
          <span className="block text-sm text-content-muted">When something is wrong, or you want a person.</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-content-faint" aria-hidden />
      </Link>

      <section aria-labelledby="parents" className="mt-10">
        <h2 id="parents" className="font-display text-display-sm font-semibold">For Parents</h2>
        <p className="mt-1 leading-relaxed text-content-muted">These need a code sent to {PARENT.firstName}’s own email, so a child can’t do them alone.</p>
        <ul className="mt-4 overflow-hidden rounded-3xl border border-line bg-surface">
          {PARENT_ACTIONS.map((a) => (
            <li key={a.id} className="border-b border-line last:border-b-0">
              <button type="button" onClick={() => setAction(a)} className="flex min-h-16 w-full items-center gap-4 px-5 py-3 text-left hover:bg-surface-brand focus-visible:-outline-offset-4">
                <span className="min-w-0 flex-1">
                  <span className={a.id === "delete" ? "block font-semibold text-coral-700" : "block font-semibold"}>{a.title}</span>
                  <span className="block text-sm text-content-muted">{a.id === "buddy" ? buddyLine : a.line}</span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-content-faint" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        {!withBuddy && chat.length ? (
          <Link href="/buddy" className="mt-2 inline-flex min-h-11 items-center font-semibold text-content-brand underline underline-offset-4">Read the Old Messages</Link>
        ) : null}
      </section>
      <section aria-labelledby="read" className="mt-10">
        <h2 id="read" className="font-display text-display-sm font-semibold">To Read</h2>
        <ul className="mt-2">
          {[
            { href: "/help", label: "Help for Parents" },
            { href: "/safety", label: "Safety and Your Child’s Data" },
          ].map(({ href, label }) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-content-brand underline underline-offset-4">{label}</Link>
            </li>
          ))}
        </ul>
      </section>
      {action ? <ParentCode key={action.id} action={action} onClose={() => setAction(null)} /> : null}
    </div>
  );
}

function ParentCode({ action, onClose }: { action: Action; onClose: () => void }) {
  const [code, setCode] = useState("");
  const [state, setState] = useState<"asking" | "wrong" | "open">("asking");
  const check = (value: string) => {
    if (value === SAMPLE_PARENT_CODE) return setState("open");
    setState("wrong");
    setCode("");
  };
  return (
    <Modal open onClose={onClose} title={action.title} size="sm">
      {state === "open" && action.id === "buddy" ? (
        <BuddySwitch onClose={onClose} />
      ) : state === "open" ? (
        <>
          <p className="leading-relaxed">{action.after}</p>
          <p className="mt-4 rounded-2xl bg-saffron-100 px-4 py-3 text-sm leading-relaxed text-saffron-900">This is where the outline stops. Nothing has been changed.</p>
          <Button className="mt-5" onClick={onClose}>Close</Button>
        </>
      ) : (
        <>
          <p id="code-help" className="mb-5 leading-relaxed text-content-muted">
            We sent a six-digit Parent Code to {PARENT.emailHint}. It works once, for 10 minutes.
          </p>
          <CodeInput
            label="Parent Code"
            value={code}
            invalid={state === "wrong" && code === ""}
            aria-describedby="code-help code-error"
            onChange={(v) => {
              setCode(v);
              if (v) setState("asking");
            }}
            onComplete={check}
          />
          <p id="code-error" role="alert" className="mt-3 min-h-6 text-sm font-semibold text-coral-700">
            {state === "wrong" ? "That code doesn’t match the one we sent. Check the email and try again." : ""}
          </p>
        </>
      )}
    </Modal>
  );
}
