/**
 * The one place where a page of Krama Control asks its server something.
 *
 * It never throws, and what it gives back when something went wrong is a
 * sentence for the person, written by the server or here. No page shows
 * anything else (U1).
 */
export type Refusal = { code: string; message: string; reference?: string };
export type Answer<T> = { ok: true; data: T } | { ok: false; refusal: Refusal };

/** The five ways of not being signed in. Only on these is the page covered: a
 *  wrong password is not one of them (backend/app/errors.py). */
const SIGNED_OUT = ["SIGNED_OUT", "IDLE", "TWELVE_HOURS", "ENDED", "SWITCHED_OFF"];
export const isSignedOut = (r: Refusal): boolean => SIGNED_OUT.includes(r.code);

export const NO_ANSWER: Refusal = { code: "NO_ANSWER", message: "Krama’s server didn’t answer. Check your connection, then try again." };
/** What was sent may still have been done. Saying "try again" could do it twice. */
export const NOT_KNOWN: Refusal = { code: "NO_ANSWER", message: "No answer came back, so this may or may not have been done. Check your connection, then look before you try again." };

/** The server's own sentence, if that is really what came back. */
export function refusalIn(body: unknown, otherwise: Refusal): Refusal {
  const error = (body as { error?: Partial<Refusal> } | null)?.error;
  if (typeof error?.code !== "string" || typeof error.message !== "string") return otherwise;
  return { code: error.code, message: error.message, ...(typeof error.reference === "string" ? { reference: error.reference } : {}) };
}

export async function ask<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<Answer<T>> {
  const otherwise = method === "GET" ? NO_ANSWER : NOT_KNOWN;
  try {
    const answer = await fetch(`${process.env.NEXT_PUBLIC_API}${path}`, {
      method,
      headers: { "X-Krama-Home": "1", ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      // The sign-in is a cookie that no script can read, this one included.
      credentials: "include",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(45_000),
    });
    if (answer.status === 204) return { ok: true, data: undefined as T };
    const said: unknown = await answer.json();
    return answer.ok ? { ok: true, data: said as T } : { ok: false, refusal: refusalIn(said, otherwise) };
  } catch {
    return { ok: false, refusal: otherwise };
  }
}
