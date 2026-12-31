"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { Sheet } from "@/components/control/Look";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { CodeInput } from "@/components/ui/CodeInput";
import type { Answer, Refusal } from "@/lib/desk/ask";
import { inFours, type Square } from "@/lib/desk/staff";
import { cn } from "@/lib/utils";

/** What the server said no to, in its own words. */
export function Refused({ refusal, className }: { refusal: Refusal | null; className?: string }) {
  return (
    <div role="alert" className={cn("empty:hidden", className)}>
      {refusal ? (
        <div className="rounded-2xl border border-coral-200 bg-coral-50 px-4 py-3 leading-relaxed text-coral-800">
          <p className="font-semibold">{refusal.message}</p>
          {refusal.code === "BROKEN" && refusal.reference ? <p className="mt-1 text-sm">Reference: {refusal.reference}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

/** What was just done. It takes the focus: the form that did it has gone. */
export function Done({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.focus();
  }, []);
  return (
    <div ref={box} tabIndex={-1} role="status" className="kc-done scroll-mt-24 flex-nowrap items-start py-3 leading-normal">
      <Check className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <p>{children}</p>
    </div>
  );
}

/** One thing sent at a time: a second press while the first is on its way does
 *  nothing, and an old refusal goes when a new try begins. */
export function useSending() {
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const underWay = useRef(false);
  const send = useCallback(async <T,>(asked: () => Promise<Answer<T>>): Promise<Answer<T> | null> => {
    if (underWay.current) return null;
    underWay.current = true;
    setBusy(true);
    setRefusal(null);
    const answer = await asked();
    underWay.current = false;
    setBusy(false);
    if (!answer.ok) setRefusal(answer.refusal);
    return answer;
  }, []);
  return { busy, refusal, setRefusal, send };
}

/** The dark page outside: nothing of Krama Control shows behind it. */
export function Outside({ title, children, line }: { title: string; line?: React.ReactNode; children: React.ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), [title]);
  return (
    <main className="on-ink kc kc-out">
      <p className="kc-name">
        <LogoMark className="h-11 w-11" />
        Krama Control
      </p>
      <section className="kc-page">
        <div className="kc-side">
          <h1 ref={heading} tabIndex={-1} className="kc-title">{title}</h1>
          {line ? <div className="kc-lead">{line}</div> : null}
        </div>
        <Sheet>{children}</Sheet>
      </section>
    </main>
  );
}

/** The code from the authenticator app, or a back-up code in its place. */
export function CodeBox({ value, onChange, onComplete, backUp, setBackUp, refused }: {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  backUp: boolean;
  setBackUp: (yes: boolean) => void;
  refused: boolean;
}) {
  return (
    <div>
      {backUp ? (
        <Field tall label="Back-Up Code" hint="One of the ten you kept, like ABCD-EFGH-JKMN. Each works once." autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} maxLength={40} value={value} onChange={onChange} />
      ) : (
        <CodeInput large label="Code From Your Authenticator App" value={value} onChange={onChange} onComplete={onComplete} invalid={refused} />
      )}
      <button type="button" onClick={() => setBackUp(!backUp)} className="kc-link mt-1.5">
        {backUp ? "Use the Authenticator App" : "Use a Back-Up Code"}
      </button>
    </div>
  );
}

/** Adds Krama Control to a phone, and asks for the first code back. */
export function AddToPhone({ square, code, setCode, onCode, busy, refusal }: {
  square: Square;
  code: string;
  setCode: (code: string) => void;
  onCode: (code: string) => void;
  busy: boolean;
  refusal: Refusal | null;
}) {
  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        onCode(code);
      }}
    >
      <ol className="grid list-decimal gap-2 pl-5 leading-relaxed">
        <li>Open an authenticator app on your phone, such as Google Authenticator or Microsoft Authenticator.</li>
        <li>Add an account, and scan this square.</li>
        <li>Type the six digits it shows for Krama Control.</li>
      </ol>
      <div className="grid justify-items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn by our server, and sent in the answer itself */}
        <img src={square.square} alt="The square to scan with an authenticator app" className="w-52 max-w-full rounded-2xl border border-line bg-white" />
        <p className="text-sm leading-relaxed text-content-muted">
          Can’t scan it? Type this key into the app: <strong className="block font-mono text-base font-semibold tracking-wide text-content [overflow-wrap:anywhere]">{inFours(square.secret)}</strong>
        </p>
      </div>
      <CodeInput large label="Code From Your Authenticator App" value={code} onChange={setCode} onComplete={onCode} invalid={refusal?.code === "NEW_CODE_WRONG"} />
      <Refused refusal={refusal} />
      <Button type="submit" size="xl" loading={busy} disabled={code.length < 6} className="w-full sm:w-fit">Check the Code</Button>
    </form>
  );
}

/** Ten codes, shown this once. */
export function KeepTheseCodes({ codes, onKept, action }: { codes: string[]; onKept: () => void; action: string }) {
  const [copied, setCopied] = useState<"no" | "yes" | "refused">("no");
  return (
    <div>
      <p className="leading-relaxed">If you ever don’t have your phone, one of these gets you in. Each works once. <strong className="font-semibold">They are shown only now,</strong> so put them in your password manager or write them down.</p>
      <ul aria-label="Your Back-Up Codes" className="mt-4 grid grid-cols-1 gap-x-6 gap-y-1 rounded-2xl border border-line bg-[#f7f5fd] px-5 py-4 font-mono text-base tracking-wide min-[400px]:grid-cols-2">
        {codes.map((c) => <li key={c}>{c}</li>)}
      </ul>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button
          variant="secondary"
          size="xl"
          onClick={() => {
            // Some browsers refuse this. The codes are on the page either way.
            navigator.clipboard.writeText(codes.join("\n")).then(() => setCopied("yes"), () => setCopied("refused"));
          }}
        >
          {copied === "yes" ? "Copied" : "Copy All Ten"}
        </Button>
        <Button size="xl" onClick={onKept}>{action}</Button>
      </div>
      <p role="status" className="mt-3 text-sm leading-relaxed text-content-muted empty:hidden">
        {copied === "yes" ? "Paste them somewhere safe now, then copy something else." : copied === "refused" ? "This browser didn’t allow copying. Write them down instead." : null}
      </p>
    </div>
  );
}
