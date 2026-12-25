/** Every page of Krama Control, for the report of a page that broke
 *  (lib/faults.ts). Kept on this side, so no family's page holds the list. */
export const CONTROL_PAGES: readonly string[] = [
  "/control", "/control/families", "/control/families/[familyId]", "/control/history",
  "/control/learning/courses", "/control/learning/insights", "/control/learning/path",
  "/control/review/questions", "/control/review/replies", "/control/review/worrying", "/control/settings/buddy",
  "/control/settings/buddy/words", "/control/settings/notices", "/control/settings/plans", "/control/today",
];
