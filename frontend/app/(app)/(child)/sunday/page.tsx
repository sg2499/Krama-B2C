"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Copy, Printer, Share2 } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { Button, ButtonLink } from "@/components/ui/Button";
import { formatDays } from "@/lib/dates";
import { COMING_SKILL_IDS, CURRENT_SKILL_ID, TITLES, findSkill } from "@/lib/sample/course";
import { CHILD } from "@/lib/sample/family";
import { useHome } from "@/lib/store";
import { cn } from "@/lib/utils";
import { checkDays, planWeek, sundayPage, type SundayPage } from "@/lib/week";
import { comesNext, notYetLine, provedLine, shareText, weekHeadline, type ComesNext } from "@/lib/weekView";

const DAYS = [["Mon", "Monday"], ["Tue", "Tuesday"], ["Wed", "Wednesday"], ["Thu", "Thursday"], ["Fri", "Friday"], ["Sat", "Saturday"], ["Sun", "Sunday"]] as const;

/** The week for the child's parents, worked out by rule from the record. Every
 *  sentence about a skill is in lib/weekView.ts, for the screen, for paper and
 *  for a message alike. The printed page is this same page (look.css). */
export default function Sunday() {
  const { records, today, nextOf, prefs, stoppedOn } = useHome();
  const page = sundayPage(records, today);
  const name = CHILD.firstName;
  const week = formatDays(page.from, page.sunday);
  const quiet = page.daysPractised === 0;
  const stopped = stoppedOn === today;
  const plan = planWeek({
    today,
    prefs,
    records,
    titles: TITLES,
    stopped,
    current: { id: CURRENT_SKILL_ID, title: TITLES[CURRENT_SKILL_ID]! },
    upNext: COMING_SKILL_IDS.map((id) => ({ id, title: TITLES[id]! })),
  });
  const next = comesNext(plan, checkDays({ records, today, testOn: prefs.testOn, stopped, currentId: CURRENT_SKILL_ID }), TITLES, today);
  const ask = [...page.proved.map((p) => p.skillId), ...page.notYet].map((id) => findSkill(id)?.skill.content?.askYourChild).find(Boolean);

  return (
    <>
      <section className={cn("k-night k-under-top k-sunday", quiet && "k-sunday-only")}>
        <div className="k-row">
          <div className="on-ink k-sunday-words">
            <p className="k-print-only k-shown-brand">
              <LogoMark className="h-9 w-9" />
              Krama Home
            </p>
            <p className="k-sunday-for">
              Sunday Page for {name}’s Parents, <span className="whitespace-nowrap">{week}</span>
            </p>
            <h1 className="k-sunday-title">{weekHeadline(page, name)}</h1>
            {quiet ? <p className="k-lead k-night-soft mt-4">No practice this week. One ten-minute day is enough to begin again.</p> : null}
            {page.proved.length ? (
              <ul className="k-sunday-proved">
                {page.proved.map((p) => (
                  <li key={p.skillId}>
                    <div className="min-w-0">
                      <h2>{TITLES[p.skillId]}</h2>
                      <p>{provedLine(p)}</p>
                    </div>
                    <Link href={`/proof/${p.skillId}`} aria-label={`See the Proof: ${TITLES[p.skillId]}`} className="no-print k-sunday-see">
                      See the Proof
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          {ask ? (
            <section aria-labelledby="ask" className="k-ask">
              <h2 id="ask" className="k-ask-title">Ask {name} at Dinner</h2>
              <blockquote>“{ask}”</blockquote>
              <p>Then ask “How do you know?” and listen. The answer, and what to listen for, is in your email, because {name} reads this page too.</p>
              <span aria-hidden className="k-ask-end" />
            </section>
          ) : (
            <NextBlock next={next} quiet={quiet} />
          )}
          <Sharing text={shareText({ page, name, week, titles: TITLES, nextOf })} name={name} quiet={quiet} />
        </div>
      </section>
      {quiet ? null : (
        <div className="k-paper k-sunday-more">
          <div className={cn("k-row", !ask && "k-sunday-two")}>
            <section aria-labelledby="work">
              <h2 id="work">What Needs Work</h2>
              {page.notYet.length ? (
                <ul className="k-sunday-list">
                  {page.notYet.map((id) => (
                    <li key={id}>
                      <strong>{TITLES[id]}</strong>
                      <span>{notYetLine(nextOf(id))}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-content-muted">No check showed a gap this week.</p>
              )}
            </section>
            <HowItWent page={page} name={name} />
            {ask ? (
              <section aria-labelledby="next">
                <h2 id="next">What Comes Next</h2>
                <NextList next={next} />
              </section>
            ) : null}
          </div>
        </div>
      )}
    </>
  );
}

const DONE = "The plan for this chapter is done.";

function NextList({ next }: { next: ComesNext[] }) {
  if (!next.length) return <p className="mt-3 text-content-muted">{DONE}</p>;
  return (
    <ul className="k-sunday-list">
      {next.map(({ name, part }) => (
        <li key={name + part}>
          <strong>{name}</strong>
          <span>{part}</span>
        </li>
      ))}
    </ul>
  );
}

/** Where the dinner question would be, in a week that has none. */
function NextBlock({ next: [first, ...rest], quiet }: { next: ComesNext[]; quiet: boolean }) {
  return (
    <section aria-labelledby="next" className="on-ink k-ask k-ask-next">
      <h2 id="next" className="k-ask-title">What Comes Next</h2>
      <p className="k-ask-first">{first ? `${first.name}: ${first.part}` : DONE}</p>
      {rest.length || (quiet && first) ? (
        <div className="k-ask-rest">
          {rest.map(({ name, part }) => (
            <p key={name + part}>
              {name}: {part}
            </p>
          ))}
          {quiet && first ? <p>It is saved and waiting. There is nothing to catch up on.</p> : null}
        </div>
      ) : null}
      <span aria-hidden className="k-ask-end" />
    </section>
  );
}

function HowItWent({ page, name }: { page: SundayPage; name: string }) {
  const counts = ([["Right Without Help", page.alone], ["Right With Help", page.withHelp], ["Not Yet Right", page.answered - page.alone - page.withHelp]] as const).filter(([, n]) => n > 0);
  return (
    <section aria-labelledby="went">
      <h2 id="went">How the Week Went</h2>
      <p className="mt-3">
        {name} practised on {page.daysPractised} {page.daysPractised === 1 ? "day" : "days"}.{counts.length ? null : " It was a Starting Check, which has no marks."}
      </p>
      <ul className="k-seven">
        {DAYS.map(([short, long], i) => {
          const on = page.practisedOn.includes(i);
          return (
            <li key={short} className={on ? "k-seven-on" : undefined}>
              <i aria-hidden />
              <span aria-hidden>{short}</span>
              <span className="sr-only">
                {long}: {on ? "practised" : "no practice"}
              </span>
            </li>
          );
        })}
      </ul>
      {counts.length ? (
        <dl className="k-tally">
          {counts.map(([label, n]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{n}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}

function Sharing({ text, name, quiet }: { text: string; name: string; quiet: boolean }) {
  const [said, setSaid] = useState("");
  // Where the device has its own share box, that is what opens, so the button
  // says so. Known only in the browser, after the page has loaded.
  const [hasShareBox, setHasShareBox] = useState(false);
  useEffect(() => setHasShareBox(typeof navigator.share === "function"), []);

  async function share() {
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
      await navigator.clipboard.writeText(text);
      setSaid("Copied. Paste it into any message.");
    } catch {
      setSaid("This browser didn’t allow copying. Use Print or Save as PDF.");
    }
  }

  return (
    <div className="no-print on-ink k-sunday-ways">
      <div className="k-sunday-buttons">
        {quiet ? <ButtonLink href="/plan" variant="gold" size="xl">See the Plan</ButtonLink> : null}
        <Button variant={quiet ? "quiet" : "gold"} size="xl" className="max-md:px-3" leadingIcon={<Share2 className="h-4 w-4" />} onClick={share}>{hasShareBox ? "Share" : "Share on WhatsApp"}</Button>
        {quiet ? null : <Button variant="quiet" size="xl" className="max-md:px-3" leadingIcon={<Copy className="h-4 w-4" />} onClick={copy}>Copy as Text</Button>}
        <Button variant="quiet" size="xl" className="max-md:px-3" leadingIcon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
          <span>Print<span className="max-md:sr-only"> or Save as PDF</span></span>
        </Button>
      </div>
      <p role="status" className="font-semibold text-saffron-200 empty:hidden">{said}</p>
      <p className="k-sunday-note">Sharing sends {name}’s first name and the skills on this page, to whoever you choose. Krama never shares this page itself.</p>
    </div>
  );
}
