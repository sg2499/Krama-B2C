/**
 * What a child can join now. One list, read by every page that names it, so a
 * new class, subject or board is added here and nowhere else.
 */
export type Open = { board: string; classNumber: number; subjects: readonly string[] };

export const OPEN_NOW: readonly Open[] = [{ board: "CBSE", classNumber: 5, subjects: ["Maths"] }];

const names = (list: readonly Open[]) => list.flatMap((o) => o.subjects.map((s) => `${o.board} Class ${o.classNumber} ${s}`));

/** The list as it is said in a sentence: "A, B and C". */
export function openNow(list: readonly Open[] = OPEN_NOW): string {
  const all = names(list);
  return all.length > 1 ? `${all.slice(0, -1).join(", ")} and ${all.at(-1)}` : all.join("");
}
export const isOrAre = (list: readonly Open[] = OPEN_NOW): "is" | "are" => (names(list).length === 1 ? "is" : "are");
