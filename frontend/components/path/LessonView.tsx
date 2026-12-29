import { ReadAloud } from "@/components/ui/ReadAloud";
import type { Skill } from "@/lib/types";
import { Maths } from "./Maths";
import { AreaPicture, FractionPicture } from "./Pictures";

/** The first reading, on the white sheet of a step: one idea, one picture to
 *  change, one worked example. */
export function LessonView({ skill, heading: Heading = "h1" }: { skill: Skill; heading?: "h1" | "h2" }) {
  return (
    <article>
      <div className="k-lesson-head">
        <Heading className="k-room-title">{skill.title}</Heading>
        <LessonAloud skill={skill} />
      </div>
      <p className="k-lead mt-1.5 text-content-muted">{skill.content!.lesson.goal}</p>
      <div className="mt-6">
        <LessonBody skill={skill} below={Heading} />
      </div>
    </article>
  );
}

export function LessonAloud({ skill, onNight }: { skill: Skill; onNight?: boolean }) {
  const { lesson } = skill.content!;
  return <ReadAloud onNight={onNight} text={`${lesson.before} ${lesson.idea} ${lesson.example}`} />;
}

/** The words, the picture beside them if there is room, and the example under
 *  both. It fits the place it is put in, not the window. */
export function LessonBody({ skill, below = "h1" }: { skill: Skill; below?: "h1" | "h2" }) {
  const { lesson } = skill.content!;
  const Heading = below === "h1" ? "h2" : "h3";
  return (
    <div className="k-leaf">
      <div className="k-leaf-two">
        <div className="k-leaf-words">
          <section>
            <Heading className="k-h3">Before You Start</Heading>
            <p><Maths>{lesson.before}</Maths></p>
          </section>
          <section>
            <Heading className="k-h3">The Idea</Heading>
            <p><Maths>{lesson.idea}</Maths></p>
          </section>
        </div>
        {lesson.picture === "fraction" ? <FractionPicture /> : <AreaPicture />}
      </div>
      <section className="k-leaf-example">
        <Heading className="k-h3">Worked Example</Heading>
        <p><Maths>{lesson.example}</Maths></p>
      </section>
    </div>
  );
}
