import type { Answer, Preferences, SkillRecord } from "../types";

/** An invented family. No real child's or parent's details are in this app. */
export const CHILD = { firstName: "Anaya", className: "Class 5", board: "CBSE" } as const;
export const PARENT = { firstName: "Meera", emailHint: "m•••••@example.com", mobileHint: "••••• ••210" } as const;

/** The day the outline opens on. Sample Controls move it forward. */
export const SAMPLE_START = "2026-12-23";
/** The only code the sample Parent Code step accepts. */
export const SAMPLE_PARENT_CODE = "246810";

export const DEFAULT_PREFERENCES: Preferences = { chapterId: "ch2", days: [1, 2, 3, 4, 5], minutes: 15, testOn: null };

function answer(questionId: string, given: string, right: boolean, on: string): Answer {
  return { questionId, given, right, tries: 1, helped: false, on };
}

/** One skill Anaya has already finished, so that a full Proof Page exists. */
export function startingRecords(): Record<string, SkillRecord> {
  return {
    "perimeter-and-area": {
      start: [answer("P5-AREA-01", "C", true, "2026-12-03"), answer("P5-AREA-02", "A", false, "2026-12-03")],
      learnedOn: "2026-12-03",
      practise: [
        answer("P5-AREA-03", "A", true, "2026-12-04"),
        answer("P5-AREA-04", "26 cm", true, "2026-12-04"),
        answer("P5-AREA-05", "28 cm²", true, "2026-12-04"),
      ],
      apply: [answer("P5-AREA-06", "D", true, "2026-12-07")],
      fix: [],
      check: {
        openedOn: "2026-12-08",
        finishedOn: "2026-12-08",
        answers: [answer("P5-AREA-08", "C", true, "2026-12-08"), answer("P5-AREA-09", "36 cm²", true, "2026-12-08")],
      },
      followup: {
        openedOn: "2026-12-15",
        finishedOn: "2026-12-15",
        answers: [answer("P5-AREA-10", "B", true, "2026-12-15"), answer("P5-AREA-11", "A", true, "2026-12-15")],
      },
    },
  };
}
