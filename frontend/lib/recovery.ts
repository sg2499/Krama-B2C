import type { Question, Skill } from "./types";

/**
 * A Recovery Session: the picture, then a small question or two that go with
 * the skill, one at a time, then the end. A skill may have no small questions,
 * and then the picture is the whole of it. Nothing in it is marked: the fresh
 * check that follows is what decides.
 */
type Asked = Question & { buddyAsk: NonNullable<Question["buddyAsk"]> };

export function smallQuestions(content: NonNullable<Skill["content"]>): Asked[] {
  return content.questions.filter((q): q is Asked => Boolean(q.buddyAsk) && (q.step === "fix" || q.step === "practise")).slice(-2);
}

/** The picture is part 0, the small questions follow, and this is the end. */
export const endOf = (asked: number): number => asked + 1;
