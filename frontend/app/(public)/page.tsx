import type { Metadata } from "next";
import Link from "next/link";
import { ClimbOnce } from "@/components/path/Climb";
import { BuddyExample } from "@/components/public/BuddyExample";
import { StartLine, WayIn } from "@/components/public/StartButtons";
import { PRODUCT_NAME } from "@/lib/brand";
import { FOLLOW_UP_DAYS, MINUTES, STEP_NAME } from "@/lib/path";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: { absolute: `${PRODUCT_NAME}: See What Your Child Can Do Alone` } };

/* Boards, classes and subjects are added over time, so this page names none.
   What is open today is on What You Get, and nowhere else. */

const PROOF = [
  { name: "The Questions", line: "Every one, in full." },
  { name: "The Answers", line: "Your child’s own, as they gave them." },
  { name: "The Help", line: "None with the questions." },
  { name: "The Marking", line: "By Krama’s fixed rules, not by AI." },
];

const WEEK = [
  { day: "Tuesday", what: STEP_NAME.learn, pip: "k-pip-done" },
  { day: "Today", what: `${STEP_NAME.practise} and ${STEP_NAME.apply}`, pip: "k-pip-now" },
  { day: "Thursday", what: STEP_NAME.check, pip: "" },
];

const SUNDAY = [
  { name: "Done Alone", line: "What your child did this week with no help." },
  { name: "Not There Yet", line: "What still needs time, said honestly." },
  { name: "One Question for Dinner", line: "Something to ask at the table. The answer goes to your email." },
];

const NEVER = [
  { name: "No Sales Calls", line: "We don’t ask for your number so that someone can ring you." },
  { name: "No Automatic Charge", line: "A plan ends when it ends. You choose whether to take another." },
  { name: "No Leaderboards", line: "Your child is never ranked against other children." },
  { name: "No Help in a Check", line: "What a Proof Page shows is what your child did without us." },
];

const minutes = `${MINUTES.slice(0, -1).join(", ")} or ${MINUTES.at(-1)}`;

export default function Home() {
  return (
    <>
      <section aria-label="Krama Home" className="on-ink k-night k-hero k-under-top">
        <ClimbOnce />
        <div className="k-row">
          <div className="k-hero-words">
            <h1 className="k-display">
              See what your child can do <span className="k-goldword">alone.</span>
            </h1>
            <p className="k-lead k-night-soft mt-4 max-w-[500px] md:mt-6">
              Short practice at home, on the days you choose. When a skill is learnt, you see what your child did with no help, and again a week later.
            </p>
            <WayIn other={{ href: "/sign-in", label: "Sign In" }} className="k-hero-ways md:mt-8" />
          </div>
        </div>
      </section>

      <section aria-labelledby="proof" className="on-ink k-pad bg-[linear-gradient(#120e2b,#1a1542)] text-white">
        <div className="k-row">
          <h2 id="proof" className="k-h2 k-title">Not a score. The answers themselves.</h2>
          <p className="k-lead k-night-soft k-line">Every skill your child learns gets a Proof Page. A skill counts as Mastered only when both days are right.</p>
          <div className="k-full k-sheet k-proof">
            <div className="k-proof-when">
              <h3 className="font-display text-[1.375rem] font-semibold leading-tight tracking-[-0.016em] md:text-[2.125rem]">{STEP_NAME.check}</h3>
              <p className="mt-1.5 text-content-muted">When the skill is learnt.</p>
            </div>
            <div className="k-proof-when">
              <h3 className="font-display text-[1.375rem] font-semibold leading-tight tracking-[-0.016em] md:text-[2.125rem]">{STEP_NAME.followup}</h3>
              <p className="mt-1.5 text-content-muted">Seven days later, with different questions.</p>
            </div>
            <div aria-hidden className="k-proof-days">
              <span>{Array.from({ length: FOLLOW_UP_DAYS }, (_, i) => <i key={i} />)}</span>
              <span><b className="k-orb" /></span>
            </div>
            {PROOF.map(({ name, line }) => (
              <div key={name} className="k-fact">
                <h4 className="font-bold text-content-brand">{name}</h4>
                <p className="mt-1.5 leading-relaxed text-content-muted">{line}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="day" className="k-pad bg-(--k-pale)">
        <div className="k-row items-center">
          <div className="k-words">
            <h2 id="day" className="k-h2">One job a day, then it’s over.</h2>
            <p className="k-lead mt-6 text-content-muted">
              Your child opens Krama Home and finds one job, not a menu. You choose the days, and {minutes} minutes. When it’s done, the screen says so and lets your child go.
            </p>
            <More href="/how-it-works">See How It Works</More>
          </div>
          <div className="k-thing k-pair">
            <div className="on-ink k-night k-card">
              <span aria-hidden className="k-orb" />
              <h3 className="mt-6 font-display text-[2.125rem] font-semibold leading-tight tracking-[-0.016em]">{STEP_NAME.practise}</h3>
              <p className="k-night-soft mt-2">Three questions, and hints are open.</p>
              <p className="k-night-soft mt-auto pt-8">Then one from daily life, and that is the day done.</p>
            </div>
            <div className="k-card k-card-white">
              <h3 className="k-h3">Your Child’s Week</h3>
              <ul className="k-week mt-3">
                {WEEK.map(({ day, what, pip }) => (
                  <li key={day}>
                    <i aria-hidden className={cn("k-pip", pip)} />
                    <span className={cn(day === "Today" && "font-bold")}>{day}</span>
                    <span className={cn("text-right", day === "Today" ? "font-bold text-content-brand" : "text-content-muted")}>{what}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="buddy" className="on-ink k-night k-pad">
        <div className="k-row items-center">
          <BuddyExample>
            <h2 id="buddy" className="k-h2">Krama Buddy asks before it tells.</h2>
            <p className="k-lead k-night-soft mt-6">
              It sits beside your child and helps them find the next step. It is an AI, and it says so. You can read every message, or say no to it and keep everything else.
            </p>
            <More href="/safety" night>Read About Safety</More>
          </BuddyExample>
        </div>
      </section>

      <section aria-labelledby="sunday" className="k-pad bg-white">
        <div className="k-row items-center">
          <div className="k-words">
            <h2 id="sunday" className="k-h2">Two minutes for you, every Sunday.</h2>
            <p className="k-lead mt-6 text-content-muted">The Sunday Page is written for you, in plain words, with no charts to work out.</p>
          </div>
          <div className="k-thing k-card k-card-white k-letter">
            {SUNDAY.map(({ name, line }) => (
              <div key={name}>
                <h3 className="k-h3">{name}</h3>
                <p className="text-content-muted">{line}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="never" className="k-pad bg-(--k-pale)">
        <div className="k-row">
          <h2 id="never" className="k-h2 k-title">What we won’t do.</h2>
          <div className="k-full k-facts">
            {NEVER.map(({ name, line }) => (
              <div key={name} className="k-fact">
                <h3 className="k-h3">{name}</h3>
                <p className="mt-3 leading-relaxed text-content-muted">{line}</p>
              </div>
            ))}
          </div>
          <div className="col-span-full"><More href="/money-promise">Read Our Money Promise</More></div>
        </div>
      </section>

      <section aria-labelledby="start" className="on-ink k-night k-pad">
        <div className="k-row">
          <div className="k-title">
            <h2 id="start" className="k-h2">Start with one skill.</h2>
            <StartLine className="k-lead k-night-soft mt-5 max-w-[560px]" />
            <More href="/what-you-get" night>See What Is Open Today</More>
          </div>
          <WayIn other={{ href: "/try", label: "Try One Skill" }} className="k-line md:justify-end" />
        </div>
      </section>
    </>
  );
}

function More({ href, night = false, children }: { href: string; night?: boolean; children: string }) {
  return (
    <Link href={href} className={cn("mt-6 inline-flex min-h-11 items-center font-bold underline decoration-saffron-400 decoration-2 underline-offset-[6px]", night ? "text-white hover:text-saffron-200" : "text-content-brand hover:decoration-saffron-600")}>
      {children}
    </Link>
  );
}
