import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Page, Part, Undecided } from "@/components/public/Prose";

export const metadata: Metadata = { title: "Help" };

const link = "font-semibold text-content-brand underline underline-offset-4";
const QUESTIONS: { about: string; items: { q: string; a: React.ReactNode }[] }[] = [
  {
    about: "Getting Started",
    items: [
      { q: "What do we need?", a: "A phone, tablet or computer with an up-to-date browser. There is no app to install." },
      { q: "How much time does it take?", a: "You choose 10, 15 or 20 minutes, and the days. The plan keeps to them." },
      { q: "We have two children. Can they share?", a: "No. Each child has their own account, so each one’s proof is their own. The same parent can hold both." },
      { q: "Is this instead of a tutor?", a: "No. It works beside school and a tutor, and shows what to work on next." },
    ],
  },
  {
    about: "Learning",
    items: [
      { q: "My child is stuck. What happens?", a: "“I’m Stuck” brings a hint. After that comes one short question, and then your child can ask to be shown how." },
      { q: "Why is there no help with the questions in a check?", a: "Because the check answers one question: can your child do this alone? A worry can still be told: to the Buddy, or through Talk to Someone. Neither helps with the questions." },
      { q: "What does Mastered mean?", a: "Two new questions right, with no help on them, and two more right a week later. Nothing else earns that word." },
      { q: "A check went wrong. Is that bad?", a: "No. It found something early. A Recovery Session takes the idea slowly, and a fresh check follows." },
      { q: "A right answer was marked wrong. What do we do?", a: "Press “This Doesn’t Look Right” under the question. A person at Krama checks it." },
    ],
  },
  {
    about: "The Buddy and Your Account",
    items: [
      { q: "Can I read what my child writes to the Buddy?", a: "Yes, all of it, in your child’s account. Your child is told this at the first meeting." },
      { q: "Can I say no to the Buddy?", a: "Yes, when you join or later. Lessons, practice, hints and checks work without it. To change your answer, open your child’s account and choose Krama Buddy." },
      { q: "Does it speak Hindi?", a: "The Buddy can write in Hinglish. Lessons and questions stay in English, as they are at school." },
      { q: "We forgot the password. What do we do?", a: <>Go to <Link href="/forgotten-password" className={link}>Forgotten Password</Link>. A code to your email lets you choose a new one.</> },
      { q: "What is the Parent Code?", a: "A six-digit code sent to you, for the things only a parent should do: paying, cancelling, changing your answer about the Buddy, changing your contact, or deleting the account." },
      { q: "What do you keep about my child?", a: <>It is all on one page: <Link href="/safety" className={link}>Safety and Your Child’s Data</Link>.</> },
    ],
  },
];

export default function Help() {
  return (
    <Page title="Help" lead="Short answers to what parents ask first.">
      {QUESTIONS.map(({ about, items }) => (
        <Part key={about} title={about}>
          <div>
            {items.map(({ q, a }) => (
              <details key={q} className="group border-b border-line">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-lg py-3 font-semibold hover:text-content-brand [&::-webkit-details-marker]:hidden">
                  {q}
                  <ChevronDown className="h-5 w-5 shrink-0 text-content-subtle transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <p className="pb-5 pr-8 text-content-muted">{a}</p>
              </details>
            ))}
          </div>
        </Part>
      ))}
      <Part title="Write to Us">
        <Undecided>
          <p>Our contact address will be here before Krama Home opens.</p>
        </Undecided>
      </Part>
    </Page>
  );
}
