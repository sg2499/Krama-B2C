"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { CheckDoor, CheckRunner } from "@/components/path/CheckRunner";
import { FocusFrame } from "@/components/path/FocusFrame";
import { LessonView } from "@/components/path/LessonView";
import { PracticeRunner } from "@/components/path/PracticeRunner";
import { Beside, Room, StepLine } from "@/components/path/Room";
import { StepDone } from "@/components/path/StepDone";
import { Button } from "@/components/ui/Button";
import { stepStates } from "@/lib/path";
import { findSkill } from "@/lib/sample/course";
import { useHome } from "@/lib/store";
import type { Skill, StepKey } from "@/lib/types";

/** Runs whichever step the rules say is next. The address never names a step,
 *  so there is no way to jump to one by typing it. */
export default function StepPage() {
  const { skillId } = useParams<{ skillId: string }>();
  const { met, lock, helloBefore } = useHome();
  const router = useRouter();
  const skill = findSkill(skillId)?.skill;
  // Asked once, as the step opens. A check that ends while the Buddy is waiting
  // to say hello must still show the child how it went.
  const [helloNow] = useState(() => helloBefore(`/step/${skillId}`));
  const elsewhere = !met || helloNow ? "/welcome" : !skill?.content ? `/skill/${skillId}` : lock && lock.skillId !== skillId ? `/step/${lock.skillId}` : null;
  useEffect(() => {
    if (elsewhere) router.replace(elsewhere);
  }, [elsewhere, router]);
  if (elsewhere || !skill) return null;
  return <Runner key={skillId} skill={skill} />;
}

function Runner({ skill }: { skill: Skill }) {
  const { recordOf, nextOf, today, finishLesson } = useHome();
  const router = useRouter();
  const next = nextOf(skill.id);
  const record = recordOf(skill.id);
  // The step on screen. It changes when the child moves on, not when the
  // record does, so the end of a step can be read before the next begins.
  const [step, setStep] = useState<StepKey | null>(next.kind === "step" ? next.step : null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (step === null) router.replace(`/skill/${skill.id}`);
  }, [step, router, skill.id]);
  if (step === null) return null;

  const isCheck = step === "check" || step === "followup";
  const check = isCheck ? record[step] : undefined;
  const checkOpen = Boolean(check && !check.finishedOn);
  const finished = isCheck ? Boolean(check?.finishedOn) : done;

  const moveOn = () => {
    window.scrollTo({ top: 0 });
    setDone(false);
    setStep(next.kind === "step" ? next.step : null);
  };

  return (
    <FocusFrame skillId={skill.id} title={skill.title} step={step} states={stepStates(record, today)} closed={checkOpen}>
      {finished ? (
        <StepDone skill={skill} step={step} onNext={moveOn} />
      ) : step === "learn" ? (
        <Room
          beside={<Beside mood="ready"><StepLine step="learn" /></Beside>}
          foot={
            <Button
              size="xl"
              className="w-full sm:w-auto"
              onClick={() => {
                finishLesson(skill.id);
                window.scrollTo({ top: 0 });
                setDone(true);
              }}
            >
              I’ve Read It
            </Button>
          }
        >
          <LessonView skill={skill} />
        </Room>
      ) : isCheck ? (
        checkOpen ? (
          <CheckRunner skill={skill} step={step} />
        ) : (
          <CheckDoor skill={skill} step={step} />
        )
      ) : (
        <PracticeRunner
          key={step}
          skill={skill}
          step={step}
          onDone={() => {
            window.scrollTo({ top: 0 });
            setDone(true);
          }}
        />
      )}
    </FocusFrame>
  );
}
