import type { SkillRecord } from "./types";

/** Where the outline keeps its one record in this browser. */
export const KEPT_KEY = "krama-home-outline-1";

/** The little a public page may know: has a child joined here, and is a check
 *  open. Read only, and never an error, whatever the browser holds. */
export type Kept = { met: boolean; records: Record<string, SkillRecord> };

export function parseKept(raw: string | null): Kept {
  try {
    const found = raw ? (JSON.parse(raw) as Partial<Kept> | null) : null;
    const records = Object.entries(found?.records ?? {}).filter(([, record]) => record !== null && typeof record === "object");
    return { met: found?.met === true, records: Object.fromEntries(records) };
  } catch {
    return { met: false, records: {} };
  }
}
