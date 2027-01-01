/**
 * The one way any page asks Krama Home's server something.
 *
 * It never throws, and what it gives back when something went wrong is a
 * sentence for the person, written by the server or by the side that asked. No
 * page shows anything else (U1). Each side has its own sentences for "no answer":
 * lib/desk/ask.ts for Krama Control, lib/home/ask.ts for a family.
 */
export type Refusal = { code: string; message: string; reference?: string };
export type Answer<T> = { ok: true; data: T } | { ok: false; refusal: Refusal };

/** The server's own sentence, if that is really what came back. */
export function refusalIn(body: unknown, otherwise: Refusal): Refusal {
  const error = (body as { error?: Partial<Refusal> } | null)?.error;
  if (typeof error?.code !== "string" || typeof error.message !== "string") return otherwise;
  return { code: error.code, message: error.message, ...(typeof error.reference === "string" ? { reference: error.reference } : {}) };
}

/** Most answers come at once. Reading a file of questions takes a while. */
const PATIENCE = { usual: 45_000, file: 120_000 };

/** A Blob is sent as it is, under its own type. Anything else is sent as JSON.
 *  `otherwise` is what is said when no answer came. */
export async function askServer<T>(method: "GET" | "POST", path: string, { body, otherwise, headers = {}, patience = "usual" }: { body?: unknown; otherwise: Refusal; headers?: Record<string, string>; patience?: keyof typeof PATIENCE }): Promise<Answer<T>> {
  const file = body instanceof Blob ? body : null;
  try {
    const answer = await fetch(`${process.env.NEXT_PUBLIC_API}${path}`, {
      method,
      headers: { "X-Krama-Home": "1", ...headers, ...(body === undefined ? {} : { "Content-Type": file ? file.type : "application/json" }) },
      body: file ?? (body === undefined ? undefined : JSON.stringify(body)),
      // The sign-in is a cookie that no script can read, this one included.
      credentials: "include",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(PATIENCE[patience]),
    });
    if (answer.status === 204) return { ok: true, data: undefined as T };
    const said: unknown = await answer.json();
    return answer.ok ? { ok: true, data: said as T } : { ok: false, refusal: refusalIn(said, otherwise) };
  } catch {
    return { ok: false, refusal: otherwise };
  }
}
