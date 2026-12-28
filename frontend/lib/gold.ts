/** A heading in two parts: its last words are the gold ones. */
export function goldEnd(text: string, words = 1): [plain: string, gold: string] {
  const all = text.trim().split(" ");
  const cut = Math.max(0, all.length - words);
  return [all.slice(0, cut).join(" "), all.slice(cut).join(" ")];
}
