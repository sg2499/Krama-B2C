import { askServer, type Answer, type Refusal } from "../ask";

/** The ways of not being signed in, for a child (backend/app/errors.py). Only on
 *  these does the page wait under the sign-in. A wrong password is not one. */
const SIGNED_OUT = ["SIGNED_OUT", "ENDED", "NOT_USED", "LONG_AGO", "PASSWORD_CHANGED"];
export const isSignedOut = (r: Refusal): boolean => SIGNED_OUT.includes(r.code);
/** Somebody else has signed in on this phone since the page was opened. */
export const isOtherChild = (r: Refusal): boolean => r.code === "OTHER_CHILD";

export const NO_ANSWER: Refusal = { code: "NO_ANSWER", message: "Krama Home can’t be reached right now. Check the internet, then try again." };
/** What was sent may have been kept all the same, and sending it again does no harm. */
export const NOT_KNOWN: Refusal = { code: "NO_ANSWER", message: "No answer came back, so this may not be saved. Check the internet, then press the button again." };

/** Every question but "who is here" says which child its page was opened for. The
 *  server compares that with the sign-in, and never takes its word (W6). */
export const ask = <T>(child: string | null, method: "GET" | "POST", path: string, body?: unknown): Promise<Answer<T>> =>
  askServer<T>(method, path, { body, otherwise: method === "GET" ? NO_ANSWER : NOT_KNOWN, headers: child ? { "X-Krama-Child": child } : {} });
