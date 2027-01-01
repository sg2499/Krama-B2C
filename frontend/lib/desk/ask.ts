import { askServer, type Answer, type Refusal } from "../ask";

export { refusalIn, type Answer, type Refusal } from "../ask";

/** The five ways of not being signed in. Only on these is the page covered: a
 *  wrong password is not one of them (backend/app/errors.py). */
const SIGNED_OUT = ["SIGNED_OUT", "IDLE", "TWELVE_HOURS", "ENDED", "SWITCHED_OFF"];
export const isSignedOut = (r: Refusal): boolean => SIGNED_OUT.includes(r.code);

export const NO_ANSWER: Refusal = { code: "NO_ANSWER", message: "Krama’s server didn’t answer. Check your connection, then try again." };
/** What was sent may still have been done. Saying "try again" could do it twice. */
export const NOT_KNOWN: Refusal = { code: "NO_ANSWER", message: "No answer came back, so this may or may not have been done. Check your connection, then look before you try again." };

/** Its answer was lost, and the server says it hasn't happened. It may be at it still. */
export const NOT_SO_FAR: Refusal = { code: "NO_ANSWER", message: "No answer came back, and the server hasn’t done it so far. Wait a minute, then reload this page before you try again." };

/** A question of Krama Control's. */
export const ask = <T>(method: "GET" | "POST", path: string, body?: unknown, patience: "usual" | "file" = "usual"): Promise<Answer<T>> =>
  askServer<T>(method, path, { body, patience, otherwise: method === "GET" ? NO_ANSWER : NOT_KNOWN });
