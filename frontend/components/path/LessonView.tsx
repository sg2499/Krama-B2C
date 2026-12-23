import { ReadAloud } from "@/components/ui/ReadAloud";
import type { Skill } from "@/lib/types";
import { Maths } from "./Maths";
import { AreaPicture, FractionPicture } from "./Pictures";

/** One idea, one picture to move, one worked example. */
export function LessonView({ skill, heading: Heading = "h1" }: { skill: Skill; heading?: "h1" | "h2" }) {
  const { lesson } = skill.content!;
  return (
    <article>
      <Heading className="font-display text-display-md font-semibold">{skill.title}</Heading>
      <p className="mt-3 text-lg leading-relaxed text-content-muted">{lesson.goal}</p>
      <div className="-ml-3 mt-2">
        <ReadAloud text={`${lesson.before} ${lesson.idea} ${lesson.example}`} />
      </div>
      <div className="mt-4 grid gap-8 text-lg leading-relaxed">
        <section>
          <h2 className="font-display text-xl font-semibold">Before You Start</h2>
          <p className="mt-2"><Maths>{lesson.before}</Maths></p>
        </section>
        <section>
          <h2 className="font-display text-xl font-semibold">The Idea</h2>
          <p className="mb-5 mt-2"><Maths>{lesson.idea}</Maths></p>
          {lesson.picture === "fraction" ? <FractionPicture /> : <AreaPicture />}
        </section>
        <section className="rounded-3xl bg-surface-brand p-5 sm:p-7">
          <h2 className="font-display text-xl font-semibold">Worked Example</h2>
          <p className="mt-2"><Maths>{lesson.example}</Maths></p>
        </section>
      </div>
    </article>
  );
}
