import type { Metadata } from "next";
import Link from "next/link";
import { BuddySays } from "@/components/buddy/BuddySays";
import { Maths } from "@/components/path/Maths";
import { Staircase } from "@/components/path/Staircase";
import { SampleProof } from "@/components/public/SampleProof";
import { StartButtons } from "@/components/public/StartButtons";
import { PRODUCT_NAME } from "@/lib/brand";
import { STEPS, type StepState } from "@/lib/path";
import { DINNER_QUESTION, buddyExample } from "@/lib/public";
import { CHILD } from "@/lib/sample/family";
import type { StepKey } from "@/lib/types";

export const metadata: Metadata = { title: { absolute: `${PRODUCT_NAME}: See What Your Child Can Do Alone` } };

const HALFWAY = Object.fromEntries(STEPS.map((s, i) => [s, i < 2 ? "done" : i === 2 ? "now" : "later"])) as Record<StepKey, StepState>;

const NEVER = [
  { title: "No Sales Calls", line: "We don’t ask for your number so that someone can ring you." },
  { title: "No Automatic Charge", line: "A plan ends when it ends. You choose whether to take another." },
  { title: "No Leaderboards", line: "Your child is never ranked against other children." },
  { title: "No Help in a Check", line: "What you see on a Proof Page is what your child did without us." },
];

export default function Home() {
  const chat = buddyExample();
  return (
    <>
      <div className="relative">
        <div aria-hidden className="absolute inset-x-0 top-0 h-[calc(100%-16rem)] bg-brand-gradient" />
        <div className="on-ink relative mx-auto max-w-6xl px-4 pb-16 pt-10 text-white sm:px-6 sm:pt-16 lg:pt-20">
          <h1 className="max-w-3xl font-display text-[2.5rem] font-semibold leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">See what your child can do alone.</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-content-inverse-muted sm:text-xl sm:leading-relaxed">
            Krama Home is Maths practice for Class 5, a little on the days you choose. When a skill is learnt, you see the answers your child gave with all help closed, and again a week later.
          </p>
          <StartButtons className="mt-7" />
          <p className="mt-4 text-content-inverse-muted">Trying a skill needs no sign-up, and nothing is kept.</p>
          <div className="mt-10 sm:mt-14">
            <SampleProof />
          </div>
        </div>
      </div>

      <section aria-labelledby="day" className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-16">
        <div>
          <h2 id="day" className="font-display text-display-md font-semibold sm:text-display-lg">One Job a Day, Then It’s Over</h2>
          <div className="mt-4 grid max-w-prose gap-4 text-lg leading-relaxed">
            <p>Your child opens Krama Home and finds one job, not a menu. You choose the days, and 10, 15 or 20 minutes.</p>
            <p>A wrong answer brings a hint. Still stuck, and the Buddy asks one short question. After that, it shows the working.</p>
            <p>When the day’s part is finished, the screen says so and lets your child go.</p>
          </div>
          <More href="/how-it-works">See How It Works</More>
        </div>
        <Staircase states={HALFWAY} className="mx-auto max-w-sm" />
      </section>

      <section aria-labelledby="buddy" className="bg-canvas-deep">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 sm:py-20 md:grid-cols-2 md:gap-16">
          <div>
            <h2 id="buddy" className="font-display text-display-md font-semibold sm:text-display-lg">Krama Buddy Asks Before It Tells</h2>
            <div className="mt-4 grid max-w-prose gap-4 text-lg leading-relaxed">
              <p>The Buddy is beside your child on every screen, in English or Hinglish. It is an AI, and it tells your child so.</p>
              <p>You can read every message. You can also say no to the Buddy and keep the lessons, practice, hints and checks.</p>
            </div>
            <More href="/safety">Read About Safety</More>
          </div>
          <div className="grid content-start gap-4">
            <p className="leading-relaxed text-content-muted">The question was: <Maths>{chat.question}</Maths></p>
            <BuddySays mood="thinking"><Maths>{chat.ask}</Maths></BuddySays>
            <p className="ml-auto max-w-[85%] rounded-3xl rounded-br-md bg-brand-700 px-5 py-3.5 leading-relaxed text-white">
              <span className="sr-only">The child says: </span>
              {chat.child}
            </p>
            <BuddySays><Maths>{chat.reply}</Maths></BuddySays>
          </div>
        </div>
      </section>

      <section aria-labelledby="sunday" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <h2 id="sunday" className="font-display text-display-md font-semibold sm:text-display-lg">Two Minutes for You, on Sunday</h2>
        <p className="mt-4 max-w-prose text-lg leading-relaxed">The Sunday Page says what your child did alone, what isn’t there yet, and gives you one question to ask at dinner.</p>
        <blockquote className="mt-8 max-w-4xl border-l-4 border-saffron-400 pl-5 font-display text-2xl font-medium leading-snug sm:pl-8 sm:text-4xl sm:leading-tight">“{DINNER_QUESTION}”</blockquote>
        <p className="mt-6 max-w-prose leading-relaxed text-content-muted">The answer, and what to listen for, goes to your email, because {CHILD.firstName} reads the Sunday Page too.</p>
      </section>

      <section aria-labelledby="never" className="border-t border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <h2 id="never" className="font-display text-display-md font-semibold sm:text-display-lg">What We Won’t Do</h2>
          <dl className="mt-8 grid gap-x-12 gap-y-7 sm:grid-cols-2">
            {NEVER.map(({ title, line }) => (
              <div key={title}>
                <dt className="font-display text-xl font-semibold">{title}</dt>
                <dd className="mt-1 leading-relaxed text-content-muted">{line}</dd>
              </div>
            ))}
          </dl>
          <More href="/money-promise">Read Our Money Promise</More>
        </div>
      </section>

      <section aria-labelledby="start" className="bg-canvas-deep">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <h2 id="start" className="font-display text-display-md font-semibold sm:text-display-lg">Start With One Skill</h2>
          <p className="mt-3 max-w-prose text-lg leading-relaxed text-content-muted">One short lesson and three questions, about ten minutes, on your phone or computer.</p>
          <StartButtons className="mt-7" />
        </div>
      </section>
    </>
  );
}

function More({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="mt-6 inline-flex min-h-11 items-center font-semibold text-content-brand underline decoration-saffron-400 decoration-2 underline-offset-[6px] hover:decoration-saffron-600">
      {children}
    </Link>
  );
}
