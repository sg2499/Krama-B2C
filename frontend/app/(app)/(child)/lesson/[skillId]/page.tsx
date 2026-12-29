"use client";

import { useEffect } from "react";
import { useParams } from "next/navigation";
import { HelpClosed } from "@/components/HelpClosed";
import { ChapterBand } from "@/components/learn/ChapterBand";
import { LessonAloud, LessonBody } from "@/components/path/LessonView";
import { Back } from "@/components/ui/Back";
import { ButtonLink } from "@/components/ui/Button";
import { findSkill } from "@/lib/sample/course";
import { useHome } from "@/lib/store";
import { cn } from "@/lib/utils";

export default function LessonPage() {
  const { skillId } = useParams<{ skillId: string }>();
  const skill = findSkill(skillId)?.skill;
  const { openQuestion: q, noteHelp, lock } = useHome();
  // Reading the lesson in the middle of a question is a good idea, and it is help.
  useEffect(() => {
    if (!lock && q && q.skillId === skillId && q.step !== "start") noteHelp(q.skillId, q.questionId);
  }, [lock, q, skillId, noteHelp]);
  if (!skill?.content)
    return (
      <ChapterBand title="No Lesson Here Yet">
        <p className="leading-relaxed">This outline has lessons for Equivalent Fractions and for Perimeter and Area.</p>
        <ButtonLink href="/learn" size="xl" fullWidth className="mt-5">See All Chapters</ButtonLink>
      </ChapterBand>
    );
  return (
    <HelpClosed>
      <section className="k-night k-under-top k-band">
        <div className="k-row">
          <div className="on-ink k-lesson-top">
            <div className="min-w-0">
              <Back onNight href={`/skill/${skill.id}`}>Back to the Skill</Back>
              <h1 className={cn("k-skill-title", skill.title.length > 24 && "k-skill-title-long")}>{skill.title}</h1>
              <p className="k-lead k-night-soft k-skill-goal">{skill.content.lesson.goal}</p>
            </div>
            <LessonAloud skill={skill} onNight />
          </div>
        </div>
      </section>
      <section className="k-paper">
        <div className="k-edge">
          <LessonBody skill={skill} />
          <ButtonLink href={`/skill/${skill.id}`} variant="secondary" size="xl" className="mt-7">
            Back to the Skill
          </ButtonLink>
        </div>
      </section>
    </HelpClosed>
  );
}
