import type { Family } from "../sample/families";
import { TITLES } from "../sample/course";
import type { Dispute } from "./view";

/** Which skills to look at first, from each child's first Check Alone. No name
 *  goes with any of it. */
export type Missed = { skillId: string; title: string; missed: number; tried: number };
export function mostMissed(families: readonly Family[]): Missed[] {
  const bySkill = new Map<string, Missed>();
  for (const { skillId, right } of families.flatMap((f) => f.checks)) {
    const row = bySkill.get(skillId) ?? { skillId, title: TITLES[skillId] ?? "", missed: 0, tried: 0 };
    bySkill.set(skillId, { ...row, tried: row.tried + 1, missed: row.missed + (right ? 0 : 1) });
  }
  // Most children first; of two alike, the one that fewer children got right.
  return [...bySkill.values()].filter((r) => r.missed > 0).sort((a, b) => b.missed - a.missed || a.tried - b.tried || a.title.localeCompare(b.title));
}

/** The questions children say look wrong, most often first. */
export type Doubted = { questionId: string; prompt: string; skill: string; children: number; waiting: number; key: string };
export function mostDisputed(disputes: readonly Dispute[]): Doubted[] {
  const ids = [...new Set(disputes.map((d) => d.questionId))];
  return ids
    .map((questionId): Doubted => {
      const all = disputes.filter((d) => d.questionId === questionId);
      const waiting = all.filter((d) => !d.done);
      return { questionId, prompt: all[0]!.question?.prompt ?? "", skill: all[0]!.skill, children: all.length, waiting: waiting.length, key: (waiting[0] ?? all[0]!).key };
    })
    .sort((a, b) => b.children - a.children || b.waiting - a.waiting);
}
