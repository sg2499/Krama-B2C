import type { Place } from "../menu";

/** Every page of Krama Control, for the report of a page that broke
 *  (lib/faults.ts). Kept on this side, so no family's page holds the list. */
export const CONTROL_PAGES: readonly string[] = [
  "/control", "/control/families", "/control/families/[familyId]", "/control/history",
  "/control/learning/courses", "/control/learning/insights", "/control/learning/path",
  "/control/review/questions", "/control/review/replies", "/control/review/worrying", "/control/settings/buddy",
  "/control/settings/buddy/words", "/control/settings/notices", "/control/settings/plans", "/control/today",
];

/** The outline's menu: seven places. What may be a child in danger has a line of
 *  its own, so it is in view on every page. */
export function placesOf(open: (kind: "worry" | "reply" | "dispute" | "waiting") => number): Place[] {
  const review = [
    { href: "/control/review/replies", label: "Flagged Replies", count: open("reply") },
    { href: "/control/review/questions", label: "Disputed Questions", count: open("dispute") },
  ];
  return [
    { href: "/control/today", label: "Today" },
    { href: "/control/review/worrying", label: "Worrying Messages", count: open("worry"), first: true },
    // Straight to the one with something in it.
    { href: (review.find((p) => p.count) ?? review[0]!).href, label: "To Review", count: open("reply") + open("dispute"), pages: review },
    { href: "/control/families", label: "Families", count: open("waiting") },
    {
      href: "/control/learning/courses",
      label: "Learning",
      pages: [
        { href: "/control/learning/courses", label: "Courses" },
        { href: "/control/learning/path", label: "The Path" },
        { href: "/control/learning/insights", label: "Insights" },
      ],
    },
    {
      href: "/control/settings/buddy",
      label: "Settings",
      pages: [
        { href: "/control/settings/buddy", label: "Buddy" },
        { href: "/control/settings/plans", label: "Plans" },
        { href: "/control/settings/notices", label: "Notices" },
      ],
    },
    { href: "/control/history", label: "Change History" },
  ];
}
