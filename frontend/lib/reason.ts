/** Why something was changed, in the person's own words. Eight letters or digits at
 *  least, in any script. Krama's server asks the same (chapter_routes.py). */
export const REASON_LENGTH = 300;
export const hasReason = (typed: string): boolean => (typed.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 8;
