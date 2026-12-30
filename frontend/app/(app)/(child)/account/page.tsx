"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Lock } from "lucide-react";
import { TalkIcon } from "@/components/shell/TalkToSomeone";
import { Button } from "@/components/ui/Button";
import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { CodeInput } from "@/components/ui/CodeInput";
import { Modal } from "@/components/ui/Modal";
import { TALK_TO_SOMEONE } from "@/lib/plain";
import { CHILD, PARENT, SAMPLE_PARENT_CODE } from "@/lib/sample/family";
import { useHome } from "@/lib/store";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";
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
        ? `${CHILD.firstName} can write to it. You can turn it off here.`
        : "Everything else works without it. You can turn it on here.";
  const badge = buddyNow === "krama-off" ? "Off for Now" : buddy === "on" ? "On" : "Off";
  const [action, setAction] = useState<Action | null>(null);
  return (
    <section className="k-night k-under-top k-own">
      <div className="k-row">
        <div className="on-ink k-own-side">
          <h1 className="k-own-title">{CHILD.firstName}’s Account</h1>
          <p className="k-own-class">{CHILD.board} {CHILD.className}</p>
          {withBuddy ? (
            <div className="k-own-part">
              <div className="w-fit min-w-[16rem]">
                <ChoiceChips<Language>
                  look="one-of-night"
                  legend="Language the Buddy Uses"
                  name="account-language"
                  options={[
                    { value: "english", label: "English" },
                    { value: "hinglish", label: "Hinglish" },
                  ]}
                  selected={[language]}
                  onToggle={setLanguage}
                />
              </div>
              <p className="k-night-soft mt-2.5 text-[0.9375rem]">Lessons and questions stay in English, as they are at school.</p>
            </div>
          ) : null}
          <div className="k-own-part">
            <Link href="/talk-to-someone" className="k-own-talk">
              <TalkIcon className="h-7 w-7 text-saffron-200" />
              <span>
                <strong>{TALK_TO_SOMEONE.title}</strong>
                <span className="k-night-soft">When something is wrong, or you want a person.</span>
              </span>
              <ChevronRight className="h-5 w-5" aria-hidden />
            </Link>
          </div>
          <div className="k-own-read">
            <Link href="/help">Help for Parents</Link>
            <Link href="/safety">Safety and Your Child’s Data</Link>
          </div>
        </div>
        <section aria-labelledby="parents" className="k-gate">
          <h2 id="parents" className="k-gate-title">
            <Lock className="h-6 w-6 shrink-0 text-content-brand" aria-hidden />
            For Parents
          </h2>
          <p className="mt-2 leading-normal text-content-muted">These need a code sent to {PARENT.firstName}’s own email, so a child can’t do them alone.</p>
          <ul className="k-gate-list">
            {PARENT_ACTIONS.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => setAction(a)}>
                  <span className="min-w-0">
                    <strong className={a.id === "delete" ? "text-coral-700" : undefined}>{a.title}</strong>
                    <span>{a.id === "buddy" ? buddyLine : a.line}</span>
                  </span>
                  {a.id === "buddy" ? <span className={cn("k-badge", badge === "On" && "k-badge-on", badge === "Off for Now" && "k-badge-under")}>{badge}</span> : <span />}
                  <ChevronRight className="h-5 w-5 text-content-brand" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          {!withBuddy && chat.length ? (
            <Link href="/buddy" className="mt-2 inline-flex min-h-11 items-center font-semibold text-content-brand underline underline-offset-4">Read the Old Messages</Link>
          ) : null}
          <span aria-hidden className="k-gate-end" />
        </section>
      </div>
      {action ? <ParentCode key={action.id} action={action} onClose={() => setAction(null)} /> : null}
    </section>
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
    <Modal open onClose={onClose} title={action.title} look="home">
      {state === "open" && action.id === "buddy" ? (
        <BuddySwitch onClose={onClose} />
      ) : state === "open" ? (
        <>
          <p className="text-lg leading-relaxed">{action.after}</p>
          <p className="mt-4 rounded-2xl bg-saffron-100 px-4 py-3 text-sm leading-relaxed text-saffron-900">This is where the outline stops. Nothing has been changed.</p>
          <Button size="xl" fullWidth className="mt-5" onClick={onClose}>Close</Button>
        </>
      ) : (
        <>
          <p id="code-help" className="mb-5 text-lg leading-relaxed">
            We sent a six-digit Parent Code to {PARENT.emailHint}. It works once, for 10 minutes.
          </p>
          <CodeInput
            large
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
          <p id="code-error" role="alert" className="mt-3 min-h-6 font-semibold leading-relaxed text-coral-700">
            {state === "wrong" ? "That code doesn’t match the one we sent. Check the email and try again." : ""}
          </p>
        </>
      )}
    </Modal>
  );
}
