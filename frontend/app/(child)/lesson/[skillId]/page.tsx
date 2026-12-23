"use client";

import { useEffect } from "react";
import { useParams } from "next/navigation";
import { HelpClosed } from "@/components/HelpClosed";
import { Missing } from "@/components/Missing";
import { LessonView } from "@/components/path/LessonView";
import { ButtonLink } from "@/components/ui/Button";
import { findSkill } from "@/lib/sample/course";
import { useHome } from "@/lib/store";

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
      <Missing title="No Lesson Here Yet" href="/learn" action="See All Chapters">
        This outline has lessons for Equivalent Fractions and for Perimeter and Area.
      </Missing>
    );
  return (
    <HelpClosed>
      <div className="mx-auto max-w-3xl">
        <LessonView skill={skill} />
        <ButtonLink href={`/skill/${skill.id}`} variant="secondary" size="lg" className="mt-10">
          Back to the Skill
        </ButtonLink>
      </div>
    </HelpClosed>
  );
}
