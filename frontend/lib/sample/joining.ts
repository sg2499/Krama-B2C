import { CHILD, SAMPLE_PARENT_CODE } from "./family";

/**
 * What the joining pages open with: the invented family, so the outline can be
 * walked without anybody typing real details. None of it opens anything.
 */
export const SAMPLE_PARENT = { name: "Meera Rao", email: "meera@example.com", mobile: "98765 43210" } as const;
export const SAMPLE_CHILD = { firstName: CHILD.firstName, board: "CBSE", classNumber: 5 } as const;
/** The one pair the outline's Sign In page accepts. */
export const SAMPLE_SIGN_IN = { name: "anaya.r", password: "paper kite river" } as const;
/** What the Forgotten Password page is filled in with. */
export const SAMPLE_NEW_PASSWORD = "green river boat";
/** Taken already, so that a parent can be shown what happens then. */
export const SAMPLE_TAKEN = ["anaya"] as const;
/** The only code the outline accepts, wherever a code is asked for. */
export const SAMPLE_CODE = SAMPLE_PARENT_CODE;
