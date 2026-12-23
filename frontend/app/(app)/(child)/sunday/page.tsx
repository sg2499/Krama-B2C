"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Copy, Printer, Share2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { formatDay, formatDayLong } from "@/lib/dates";
import { nextFor, type Next } from "@/lib/path";
import { CURRENT_SKILL_ID, TITLES, findSkill } from "@/lib/sample/course";
import { CHILD } from "@/lib/sample/family";
import { useHome } from "@/lib/store";
import { sittingTitle, sundayPage, type SundayPage } from "@/lib/week";

function shareText(page: SundayPage): string {
  const lines = [`${CHILD.firstName}'s Maths week, up to ${formatDay(page.sunday)}`];
  for (const p of page.proved) lines.push(p.again ? `${TITLES[p.skillId]}: done alone twice, a week apart.` : `${TITLES[p.skillId]}: done alone, first check.`);
  for (const id of page.notYet) lines.push(`${TITLES[id]}: not there yet, and we are working on it.`);
  if (page.proved.length + page.notYet.length === 0) lines.push(`${page.daysPractised} ${page.daysPractised === 1 ? "day" : "days"} of practice.`);
  lines.push("From Krama Home");
  return lines.join("\n");
}

/** What is true now about a skill whose check was not passed. */
function afterCheck(next: Next): string {
  if (next.kind === "fresh-check") return "The Recovery Session is done. A fresh check comes next.";
  return "A Recovery Session comes next, then a fresh check.";
}

function howItWent(page: SundayPage): string {
  const parts = [`${page.alone} right without help`];
  if (page.withHelp) parts.push(`${page.withHelp} right with help`);
  const missed = page.answered - page.alone - page.withHelp;
  if (missed) parts.push(`${missed} not yet right`);
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0];
  return `Of ${page.answered} ${page.answered === 1 ? "question" : "questions"}, ${list}.`;
}

export default function Sunday() {
  const { records, today, recordOf, nextOf } = useHome();
  const [shared, setShared] = useState("");
  const page = sundayPage(records, today);
  const name = CHILD.firstName;
  const quiet = page.daysPractised === 0;
  // Where the device has its own share box, that is what opens, so the button
  // says so. Known only in the browser, after the page has loaded.
  const [hasShareBox, setHasShareBox] = useState(false);
  useEffect(() => setHasShareBox(typeof navigator.share === "function"), []);
  const current = nextFor(recordOf(CURRENT_SKILL_ID), today);
  const askFrom = page.proved[0]?.skillId ?? page.notYet[0];
  const ask = askFrom ? findSkill(askFrom)?.skill.content?.askYourChild : undefined;

  async function share() {
    const text = shareText(page);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text });
      } catch {
        // The parent closed the share sheet.
      }
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(shareText(page));
      setShared("Copied. Paste it into any message.");
    } catch {
      setShared("This browser didn’t allow copying. Use Print or Save as PDF.");
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="font-semibold text-content-muted">For {name}’s parents</p>
      <h1 className="mt-1 font-display text-display-md font-semibold sm:text-display-lg">Sunday Page</h1>
      <p className="mt-2 text-content-muted">
        The week from {formatDay(page.from)} to {formatDay(page.sunday)}
      </p>

      <section aria-labelledby="proved" className="mt-8 border-t-2 border-content pt-6">
        <h2 id="proved" className="font-display text-display-sm font-semibold">What {name} Can Do Alone</h2>
        {page.proved.length ? (
          <ul className="mt-4 grid gap-3">
            {page.proved.map((p) => (
              <li key={p.skillId} className="rounded-3xl border border-jade-200 bg-jade-50 p-5">
                <p className="font-display text-xl font-semibold">{TITLES[p.skillId]}</p>
                <p className="mt-1 leading-relaxed text-jade-900">
                  {p.again ? `Done alone twice, about a week apart. The second time was ${formatDayLong(p.on)}.` : `Done alone on ${formatDayLong(p.on)}. We check again a week later before it counts.`}
                </p>
                <Link href={`/proof/${p.skillId}`} className="no-print mt-2 inline-flex min-h-11 items-center font-semibold text-jade-800 underline underline-offset-4">
                  See the Proof
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 leading-relaxed text-content-muted">{quiet ? "No practice this week. One ten-minute day is enough to begin again." : "Nothing new was proved this week. Practice came first."}</p>
        )}
      </section>

      <section aria-labelledby="work" className="mt-10">
        <h2 id="work" className="font-display text-display-sm font-semibold">What Needs Work</h2>
        {page.notYet.length ? (
          <ul className="mt-3 grid gap-2">
            {page.notYet.map((id) => (
              <li key={id} className="leading-relaxed">
                <strong className="font-semibold">{TITLES[id]}</strong> isn’t there yet. {afterCheck(nextOf(id))}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 leading-relaxed text-content-muted">No check showed a gap this week.</p>
        )}
        <p className="mt-4 leading-relaxed">
          {quiet ? null : (
            <>
              {name} practised on {page.daysPractised} {page.daysPractised === 1 ? "day" : "days"}. {page.answered ? howItWent(page) : "It was a Starting Check, which has no marks."}{" "}
            </>
          )}
          {page.comingUp.map((c) => `${TITLES[c.skillId]} is checked again on ${formatDayLong(c.on)}. `)}
          {current.kind === "step" ? `Next week begins with ${TITLES[CURRENT_SKILL_ID]}: ${sittingTitle(current.step)}.` : null}
        </p>
      </section>

      {ask ? (
        <section aria-labelledby="ask" className="mt-10 rounded-4xl border border-saffron-300 bg-surface-accent p-6 sm:p-8">
          <h2 id="ask" className="font-display text-display-sm font-semibold">Ask {name} at Dinner</h2>
          <blockquote className="mt-3 font-display text-xl leading-relaxed sm:text-2xl sm:leading-relaxed">“{ask}”</blockquote>
          <p className="mt-4 leading-relaxed text-content-muted">Then ask “How do you know?” and listen. The answer, and what to listen for, is in your email, because {name} reads this page too.</p>
        </section>
      ) : null}

      <div className="no-print mt-8 flex flex-wrap gap-3">
        <Button leadingIcon={<Share2 className="h-4 w-4" />} onClick={share}>{hasShareBox ? "Share" : "Share on WhatsApp"}</Button>
        <Button variant="secondary" leadingIcon={<Copy className="h-4 w-4" />} onClick={copy}>Copy as Text</Button>
        <Button variant="secondary" leadingIcon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>Print or Save as PDF</Button>
      </div>
      <p role="status" className="mt-3 min-h-6 text-sm text-content-muted">{shared}</p>
      <p className="no-print text-sm text-content-muted">Sharing sends {name}’s first name and the skills above, to whoever you choose. Krama never shares this page itself.</p>
    </div>
  );
}
