"use client";

import { useParams } from "next/navigation";
import { ChapterBand } from "@/components/learn/ChapterBand";
import { Flight, FlightPicture } from "@/components/path/Flight";
import { StatusTag } from "@/components/StatusTag";
import { Back } from "@/components/ui/Back";
import { ButtonLink } from "@/components/ui/Button";
import { climbOf } from "@/lib/climb";
import { STEP_ACTION } from "@/lib/copy";
import { formatDayLong } from "@/lib/dates";
import { statusOf, stepStates } from "@/lib/path";
import { CURRENT_SKILL_ID, findSkill } from "@/lib/sample/course";
import { useHome } from "@/lib/store";
import { cn } from "@/lib/utils";

export default function SkillPage() {
  const { skillId } = useParams<{ skillId: string }>();
  const { recordOf, nextOf, today } = useHome();
  const found = findSkill(skillId);
  if (!found)
    return (
      <ChapterBand title="We Can’t Find That Skill">
        <p className="leading-relaxed">That link doesn’t match any skill in your book.</p>
        <ButtonLink href="/learn" size="xl" fullWidth className="mt-5">See All Chapters</ButtonLink>
      </ChapterBand>
    );
  const { skill, chapter } = found;
  const record = recordOf(skill.id);
  const next = nextOf(skill.id);
  const states = stepStates(record, today);
  const climb = climbOf(states);

  const action = !skill.content ? (
    <ButtonLink href={`/skill/${CURRENT_SKILL_ID}`} variant="quiet" size="xl">
      Open Equivalent Fractions
    </ButtonLink>
  ) : next.kind === "step" ? (
    <ButtonLink href={`/step/${skill.id}`} variant="gold" size="xl">
      {STEP_ACTION[next.step]}
    </ButtonLink>
  ) : next.kind === "recover" ? (
    <ButtonLink href={`/recovery/${skill.id}`} variant="gold" size="xl">
      Start the Recovery Session
    </ButtonLink>
  ) : (
    <ButtonLink href={`/proof/${skill.id}`} variant={next.kind === "mastered" ? "gold" : "quiet"} size="xl">
      Open the Proof Page
    </ButtonLink>
  );

  return (
    <section className="k-night k-under-top k-skill">
      <div className="k-row">
        <div className="on-ink k-skill-words">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Back onNight href={`/learn/${chapter.id}`}>
              Chapter {chapter.number}, {chapter.title}
            </Back>
            <StatusTag onNight status={statusOf(record, today)} />
            {next.kind === "wait" ? <p className="font-semibold">Check Again opens on {formatDayLong(next.opensOn)}.</p> : null}
          </div>
          <h1 className={cn("k-skill-title", skill.title.length > 24 && "k-skill-title-long")}>{skill.title}</h1>
          <p className="k-lead k-night-soft k-skill-goal">
            {skill.content ? skill.content.lesson.goal : "In this outline the questions are loaded for Equivalent Fractions. This skill will work the same way."}
          </p>
          <FlightPicture climb={climb} />
          <div className="k-skill-ways">
            {action}
            {skill.content && record.learnedOn ? (
              <ButtonLink href={`/lesson/${skill.id}`} variant="quiet" size="xl">
                Read the Lesson Again
              </ButtonLink>
            ) : null}
          </div>
        </div>
        <h2 className="sr-only">The Seven Steps</h2>
        <Flight climb={climb} states={states} />
      </div>
    </section>
  );
}
