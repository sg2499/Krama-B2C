"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PasswordField } from "@/components/ui/Field";
import { Head, panel, Section, Tag } from "@/components/control/Look";
import { formatMoment } from "@/lib/dates";
import type { Answer } from "@/lib/desk/ask";
import { ROLE_LINES, ROLE_NAMES, type Device, type Square } from "@/lib/desk/staff";
import { cn } from "@/lib/utils";
import { useDesk } from "./Desk";
import { PASSWORD_HINT } from "./FirstTime";
import { AddToPhone, CodeBox, KeepTheseCodes, Refused, useSending } from "./Parts";

type Codes = { backUpCodes: string[]; otherDevicesSignedOut?: number };

export function YourSignIn() {
  const { me } = useDesk();
  const [done, setDone] = useState<string | null>(null);
  return (
    <>
      <Head title="Your Sign-In">You are signed in as {me.name}. Your sign-in is yours alone: never share it, not even with somebody at Krama.</Head>
      {done ? <Done key={done}>{done}</Done> : null}
      <ul className={cn(panel, "overflow-hidden")}>
        {me.roles.map((role) => (
          <li key={role} className="border-b border-ink-200 px-5 py-3.5 leading-relaxed last:border-b-0">
            <p className="font-semibold">{ROLE_NAMES[role]}</p>
            <p className="text-content-muted">{ROLE_LINES[role]}</p>
          </li>
        ))}
      </ul>
      <Devices />
      <Section title="Password">
        <ChangePassword onDone={setDone} />
      </Section>
      <Section title="Your Phone">
        <NewPhone onDone={setDone} />
      </Section>
      <Section title="Back-Up Codes">
        <NewCodes onDone={setDone} />
      </Section>
    </>
  );
}

/** What was just done. It takes the focus: the form that did it has gone. */
function Done({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.focus();
  }, []);
  return (
    <div ref={box} tabIndex={-1} role="status" className="mb-6 flex items-start gap-2.5 rounded-2xl border border-jade-300 bg-jade-50 px-5 py-3.5 font-semibold leading-relaxed text-jade-900 outline-hidden">
      <Check className="mt-1 h-5 w-5 shrink-0" aria-hidden />
      <p>{children}</p>
    </div>
  );
}

function Devices() {
  const { call } = useDesk();
  const [answer, setAnswer] = useState<Answer<Device[]> | null>(null);
  const { busy, refusal, send } = useSending();
  const [ending, setEnding] = useState<string | null>(null);
  const load = async () => setAnswer(await call<Device[]>("GET", "/api/staff/devices"));
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page opens
  }, []);
  return (
    <Section title="Signed-In Devices" count={answer?.ok ? answer.data.length : undefined}>
      <Refused refusal={refusal} className="mb-4" />
      {answer?.ok ? (
        <ul className={cn(panel, "overflow-hidden")}>
          {answer.data.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-ink-200 px-5 py-4 leading-relaxed last:border-b-0">
              <div>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold">{d.device}{d.here ? <Tag>This Device</Tag> : null}</p>
                <p className="text-sm text-content-muted">Signed in {formatMoment(d.startedAt)}. Last used {formatMoment(d.lastUsedAt)}.</p>
              </div>
              {d.here ? null : (
                <Button
                  variant="secondary"
                  loading={busy && ending === d.id}
                  aria-label={`Sign out ${d.device}, signed in ${formatMoment(d.startedAt)}`}
                  onClick={async () => {
                    setEnding(d.id);
                    if (await send(() => call("POST", `/api/staff/devices/${d.id}/end`))) await load();
                  }}
                >
                  Sign It Out
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : answer ? (
        <Refused refusal={answer.refusal} />
      ) : (
        <p role="status" className="text-content-muted">Asking the server</p>
      )}
      <p className="mt-3 max-w-prose text-sm leading-relaxed text-content-muted">A device you don’t know? Sign it out, then change your password. A sign-in ends by itself after 30 minutes without use, and after 12 hours at most.</p>
    </Section>
  );
}

/** Your password and a code, asked for again before anything is changed. */
function Prove({ action, onSend, onCancel, children, ready = true }: {
  action: string;
  onSend: (password: string, code: string) => Promise<Answer<unknown>>;
  onCancel: () => void;
  children?: React.ReactNode;
  ready?: boolean;
}) {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [backUp, setBackUp] = useState(false);
  const { refresh } = useDesk();
  const { busy, refusal, setRefusal, send } = useSending();
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => form.current?.querySelector("input")?.focus(), []);
  return (
    <form
      ref={form}
      noValidate
      className={cn(panel, "grid max-w-lg gap-5 px-5 py-6")}
      onSubmit={async (e) => {
        e.preventDefault();
        const answer = await send(() => onSend(password, code));
        // A code works once, and may have been used up by the try. One of the ten
        // may be gone, so the page asks again how many are left (U2).
        if (answer?.ok) void refresh();
        else if (answer) setCode("");
      }}
    >
      <PasswordField label="Your Password Now" autoComplete="current-password" maxLength={1000} value={password} onChange={setPassword} />
      {children}
      <CodeBox
        value={code}
        onChange={setCode}
        backUp={backUp}
        setBackUp={(yes) => {
          setBackUp(yes);
          setCode("");
          setRefusal(null);
        }}
        refused={refusal?.code === "CODE_WRONG" || refusal?.code === "CODE_USED"}
      />
      <Refused refusal={refusal} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={busy} disabled={!password || code.trim().length < 6 || !ready}>{action}</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

const others = (n = 0) => (n === 0 ? "" : n === 1 ? " Your other device was signed out." : ` Your ${n} other devices were signed out.`);

function ChangePassword({ onDone }: { onDone: (said: string) => void }) {
  const { call } = useDesk();
  const [open, setOpen] = useState(false);
  const [wanted, setWanted] = useState("");
  const close = () => {
    setOpen(false);
    setWanted("");
  };
  if (!open)
    return (
      <>
        <p className="mb-3 max-w-prose leading-relaxed text-content-muted">Changing it signs you out on every other device.</p>
        <Button variant="secondary" onClick={() => setOpen(true)}>Change Your Password</Button>
      </>
    );
  return (
    <Prove
      action="Change Your Password"
      onCancel={close}
      ready={!!wanted}
      onSend={async (password, code) => {
        const answer = await call<{ otherDevicesSignedOut: number }>("POST", "/api/staff/password", { password, code, newPassword: wanted });
        if (answer.ok) {
          close();
          onDone(`Your password is changed.${others(answer.data.otherDevicesSignedOut)}`);
        }
        return answer;
      }}
    >
      <PasswordField label="Your New Password" hint={PASSWORD_HINT} autoComplete="new-password" maxLength={1000} value={wanted} onChange={setWanted} />
    </Prove>
  );
}

function NewPhone({ onDone }: { onDone: (said: string) => void }) {
  const { call, refresh } = useDesk();
  const [open, setOpen] = useState(false);
  const [square, setSquare] = useState<Square | null>(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<Codes | null>(null);
  const { busy, refusal, send } = useSending();
  const close = () => {
    setOpen(false);
    setSquare(null);
    setCode("");
    setCodes(null);
  };
  if (codes)
    return (
      <div className={cn(panel, "max-w-lg px-5 py-6")}>
        <p className="mb-3 font-semibold leading-relaxed">Your new phone works now, and the old one has stopped. So have your old back-up codes. Here are ten new ones.</p>
        <KeepTheseCodes codes={codes.backUpCodes} action="I Have Kept Them" onKept={() => {
          onDone(`Codes now come from your new phone.${others(codes.otherDevicesSignedOut)}`);
          close();
          void refresh();
        }} />
      </div>
    );
  if (square)
    return (
      <div className={cn(panel, "max-w-lg px-5 py-6")}>
        <AddToPhone
          square={square}
          code={code}
          setCode={setCode}
          busy={busy}
          refusal={refusal}
          onCode={async (typed) => {
            const answer = await send(() => call<Codes>("POST", "/api/staff/phone/finish", { ticket: square.ticket, code: typed }));
            if (!answer) return;
            setCode("");
            if (answer.ok) setCodes(answer.data);
            else if (answer.refusal.code === "START_AGAIN") setSquare(null);
          }}
        />
        <Button variant="ghost" className="mt-4" onClick={close}>Keep the Old Phone</Button>
      </div>
    );
  if (open)
    return (
      <>
        <Refused refusal={refusal} className="mb-4 max-w-lg" />
        <Prove
          action="Next"
          onCancel={close}
          onSend={async (password, typed) => {
            const answer = await call<Square>("POST", "/api/staff/phone", { password, code: typed });
            if (answer.ok) setSquare(answer.data);
            return answer;
          }}
        />
      </>
    );
  return (
    <>
      <p className="mb-3 max-w-prose leading-relaxed text-content-muted">Your sign-in codes come from an authenticator app. To change phones, have both at hand, or a back-up code. The old one works until the new one has answered.</p>
      <Button variant="secondary" onClick={() => setOpen(true)}>Move to a New Phone</Button>
    </>
  );
}

function NewCodes({ onDone }: { onDone: (said: string) => void }) {
  const { me, call, refresh } = useDesk();
  const [open, setOpen] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);
  if (codes)
    return (
      <div className={cn(panel, "max-w-lg px-5 py-6")}>
        <KeepTheseCodes codes={codes} action="I Have Kept Them" onKept={() => {
          setCodes(null);
          onDone("You have ten new back-up codes. The old ones no longer work.");
          void refresh();
        }} />
      </div>
    );
  if (open)
    return (
      <Prove
        action="Make Ten New Codes"
        onCancel={() => setOpen(false)}
        onSend={async (password, code) => {
          const answer = await call<Codes>("POST", "/api/staff/back-up-codes", { password, code });
          if (answer.ok) {
            setOpen(false);
            setCodes(answer.data.backUpCodes);
          }
          return answer;
        }}
      />
    );
  const left = me.backUpCodesLeft;
  return (
    <>
      <p className={cn("mb-3 max-w-prose leading-relaxed", left <= 3 ? "font-semibold" : "text-content-muted")}>
        {left === 0 ? "You have none left. Without your phone you could not get in, so make new ones now." : `You have ${left} of 10 left.${left <= 3 ? " Make new ones soon." : " Making new ones stops the old ones."}`}
      </p>
      <Button variant="secondary" onClick={() => setOpen(true)}>Make New Back-Up Codes</Button>
    </>
  );
}
