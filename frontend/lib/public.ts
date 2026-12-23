import { daysBetween, type Day } from "./dates";
import { startingRecords } from "./sample/family";
import { EQUIVALENT_FRACTIONS, PERIMETER_AND_AREA } from "./sample/questions";
import { answerText } from "./sampleMarking";
import type { Question, Skill } from "./types";

/**
 * What the public pages show from the course. Only server components read this
 * file, so a visitor's browser gets the few questions on the page and never the
 * rest. A question from any child's check must not be tried here: the tests
 * hold that line. In H8 these become questions kept for the public pages alone.
 */
const PUBLIC_SKILL = { id: "perimeter-and-area", title: "Perimeter and Area" } as const;

/** Try One Skill: one lesson and the three practice questions, nothing else. */
export const TRY_SKILL: Skill = {
  ...PUBLIC_SKILL,
  content: { ...PERIMETER_AND_AREA, questions: PERIMETER_AND_AREA.questions.filter((q) => q.step === "practise") },
};

export type ProofItem = { id: string; prompt: string; given: string; working: string };
export type ProofMoment = { on: Day; items: ProofItem[] };

function moment(check: { finishedOn?: Day; answers: { questionId: string; given: string }[] }): ProofMoment {
  return {
    on: check.finishedOn!,
    items: check.answers.map((a) => {
      const q = PERIMETER_AND_AREA.questions.find((x) => x.id === a.questionId)!;
      return { id: q.id, prompt: q.prompt, given: answerText(q, a.given), working: q.working };
    }),
  };
}

/** The sample Proof Page on the home page: the invented child's own record, the
 *  same one the child's screens show, so the two can't tell different stories. */
export function sampleProof(): { title: string; first: ProofMoment; second: ProofMoment; gap: number } {
  const record = startingRecords()[PUBLIC_SKILL.id]!;
  const [first, second] = [moment(record.check!), moment(record.followup!)];
  return { title: PUBLIC_SKILL.title, first, second, gap: daysBetween(first.on, second.on) };
}

/** One real exchange with the Buddy, word for word from a practice question. */
export function buddyExample(): { question: string; ask: string; child: string; reply: string } {
  const q: Question = EQUIVALENT_FRACTIONS.questions.find((x) => x.id === "P5-FRAC-04")!;
  const wrong = q.buddyAsk!.options.find((o) => !o.right)!;
  return { question: q.prompt, ask: q.buddyAsk!.ask, child: wrong.text, reply: wrong.reply };
}

export const DINNER_QUESTION = PERIMETER_AND_AREA.askYourChild;
