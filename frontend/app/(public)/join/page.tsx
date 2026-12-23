import type { Metadata } from "next";
import { JoinNow } from "@/components/public/JoinNow";
import { DraftNote, Page } from "@/components/public/Prose";

export const metadata: Metadata = { title: "Set Up Your Child’s Account" };

const STEPS = [
  { name: "You", line: "Your name, email and mobile." },
  { name: "Confirm", line: "A six-digit code, sent to your email." },
  { name: "Your Say", line: "What you agree to, one thing at a time. You can say no to the Buddy." },
  { name: "Your Child", line: "First name, board and class. Nothing more." },
  { name: "Your Child’s Sign-In", line: "A sign-in name and a password, chosen by you." },
];

export default function Join() {
  return (
    <Page title="Set Up Your Child’s Account" lead="A parent does this once, in five short steps. Then you hand the phone to your child.">
      <DraftNote className="mt-6">These steps are built next. Nothing can be filled in here yet.</DraftNote>
      <ol className="mt-8 border-t border-line-strong">
        {STEPS.map(({ name, line }, i) => (
          <li key={name} className="flex gap-4 border-b border-line-strong py-5 sm:gap-6">
            <span aria-hidden className="w-8 shrink-0 font-display text-3xl font-semibold leading-none tabular-nums text-saffron-700">{i + 1}</span>
            <div>
              <h2 className="font-display text-xl font-semibold leading-tight">{name}</h2>
              <p className="mt-1 leading-relaxed text-content-muted">{line}</p>
            </div>
          </li>
        ))}
      </ol>
      <JoinNow />
    </Page>
  );
}
