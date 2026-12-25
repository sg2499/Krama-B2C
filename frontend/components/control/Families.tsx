"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { DraftNote, LAWYER } from "@/components/public/Prose";
import { Back } from "@/components/ui/Back";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, useProblems } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { BUDDY_NAME } from "@/lib/brand";
import { formatDay } from "@/lib/dates";
import { cleanMobile, emailProblem, mobileProblem } from "@/lib/join";
import { buddySwitch, correctContact, hideEmail, hideMobile, sendCode, standing, undo, type Contact } from "@/lib/control/record";
import { ago, ASK_WORDS, dayAndAge, findFamilies, type Family } from "@/lib/control/view";
import { CHILD } from "@/lib/sample/family";
import { cn } from "@/lib/utils";
import { useControl } from "./ControlStore";
import { HistoryList } from "./History";
import { Buttons, DoneNote, Empty, Head, Lines, NO_NAMES, panel, reasonProblem, ReasonDialog, Section, Tag, type Done } from "./Parts";

const COLUMNS = "sm:grid sm:grid-cols-[1.1fr_1.1fr_1fr_1.2fr_auto] sm:items-center sm:gap-4";

export function FamilyList() {
  const { view } = useControl();
  const [typed, setTyped] = useState("");
  const found = findFamilies(view.families, typed);
  const isWaiting = (f: Family) => view.waiting.some((w) => w.family.id === f.id);
  return (
    <>
      <Head title="Families">Each family has one account: the child’s. The parent has no separate sign-in.</Head>
      <Field label="Find a Family" hint="By the child’s or the parent’s first name." value={typed} onChange={setTyped} autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={60} className="max-w-md" end={<Search className="pointer-events-none absolute inset-y-0 right-4 my-auto h-5 w-5 text-content-subtle" aria-hidden />} />
      <p role="status" className="mb-3 mt-6 font-semibold">{typed.trim() ? `${found.length} of ${view.families.length} families` : `${view.families.length} families`}</p>
      {found.length ? (
        <div className={cn(panel, "overflow-hidden")}>
          <div aria-hidden className={cn("hidden border-b border-ink-200 px-5 py-2.5 text-sm text-content-muted", COLUMNS)}>
            <span>Child</span><span>Parent</span><span>Joined</span><span>Last Practised</span><span className="w-5" />
          </div>
          <ul>
            {found.map((f) => (
              <li key={f.id} className="border-b border-ink-200 last:border-b-0">
                <Link href={`/control/families/${f.id}`} className={cn("relative block px-5 py-3 pr-12 leading-relaxed hover:bg-surface-brand focus-visible:-outline-offset-4 sm:pr-5", COLUMNS)}>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold">
                    {f.child}
                    {isWaiting(f) ? <Tag tone="waiting">Waiting for Us</Tag> : null}
                    {f.deleteAskedOn ? <Tag>Asked to Be Deleted</Tag> : null}
                  </span>
                  <span className="block"><span className="text-content-muted sm:sr-only">Parent: </span>{f.parent}</span>
                  <span className="block"><span className="text-content-muted sm:sr-only">Joined: </span>{formatDay(f.joinedOn)}</span>
                  <span className="block"><span className="text-content-muted sm:sr-only">Last practised: </span>{f.days.length ? capital(ago(f.days.at(-1)!, view.today)) : "Not begun"}</span>
                  <ChevronRight className="absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-content-faint sm:static sm:translate-y-0" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : <Empty>No family has a child or parent by that name. Try fewer letters.</Empty>}
      <Section title="Deleted">
        <ul className="grid gap-2 leading-relaxed">
          {view.deleted.map((d) => (
            <li key={d.askedOn}>A parent asked on {formatDay(d.askedOn)}, and everything was deleted on {formatDay(d.doneOn)}. No name is kept.</li>
          ))}
        </ul>
      </Section>
    </>
  );
}

const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

function Row({ name, children, action }: { name: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-x-5 gap-y-1.5 border-b border-ink-200 px-5 py-4 last:border-b-0 sm:flex-row sm:items-start">
      <dt className="shrink-0 text-content-muted sm:w-40 sm:pt-px">{name}</dt>
      <dd className="min-w-0 flex-1 leading-relaxed">{children}{action ? <div className="mt-3 flex flex-wrap gap-3">{action}</div> : null}</dd>
    </div>
  );
}

const CONTACTS = { email: { name: "Email", hint: "emailHint" }, mobile: { name: "Mobile", hint: "mobileHint" } } as const;

export function OneFamily({ id }: { id: string }) {
  const { view, control, act } = useControl();
  const [done, setDone] = useState<Done>(null);
  const [asking, setAsking] = useState<"code" | Contact | null>(null);
  const f = view.families.find((x) => x.id === id);
  if (!f)
    return (
      <>
        <Head title="No Family Here">The address may be mistyped, or the family has been deleted.</Head>
        <ButtonLink href="/control/families">Back to Families</ButtonLink>
      </>
    );
  const ask = view.waiting.find((w) => w.family.id === id)?.ask;
  const code = standing(control, "send-code", id);
  const close = () => setAsking(null);
  return (
    <>
      <Back href="/control/families">Families</Back>
      <div className="mt-2"><Head title={`${f.child}’s Family`}>{CHILD.board} {CHILD.className}. Joined {formatDay(f.joinedOn)}.</Head></div>
      <DoneNote done={done} onUndone={setDone} />
      {ask ? <p className="mb-6 rounded-2xl border border-saffron-300 bg-saffron-100 px-5 py-4 leading-relaxed text-saffron-900"><strong className="font-semibold">{f.parent} {ASK_WORDS[ask.kind]}.</strong> Asked {dayAndAge(ask.on, view.today)}.</p> : null}

      <Section title="Contact" className="mt-0">
        <dl className={panel}>
          <Row name="Parent">{f.parent}</Row>
          {(["email", "mobile"] as const).map((which) => {
            const change = standing(control, `correct-${which}`, id);
            return (
              <Row key={which} name={CONTACTS[which].name} action={change ? (
                <Button variant="secondary" onClick={() => {
                  act((c, today) => undo(c, change.id, today));
                  setDone({ text: `The change is cancelled. The ${which} stays as it was.` });
                }}>Cancel the Change</Button>
              ) : <Button variant="secondary" onClick={() => setAsking(which)}>Correct the {CONTACTS[which].name}</Button>}>
                <span className="[overflow-wrap:anywhere]">{f[CONTACTS[which].hint]}</span>
                {change ? <p className="mt-1 [overflow-wrap:anywhere]"><strong className="font-semibold">Waiting for the code we sent to {change.after}.</strong> Until it is typed in, we go on using the old one. In this outline nothing was sent, so it stays waiting.</p> : null}
              </Row>
            );
          })}
        </dl>
      </Section>

      <Section title="Getting In">
        <dl className={panel}>
          <Row name="Password" action={<Button variant="secondary" onClick={() => setAsking("code")}>Send a New-Password Code</Button>}>
            Krama can’t see it or choose it. We can only send the parent a code, and they choose a new one.
            {code ? <p className="mt-1 font-semibold">{code.after}, {formatDay(code.on)}.</p> : null}
          </Row>
        </dl>
      </Section>

      <Section title="What the Parent Agreed To">
        <dl className={panel}>
          <Row name="The Account">Yes, on {formatDay(f.joinedOn)}. No account opens without it.</Row>
          <Row name={BUDDY_NAME}><strong className="font-semibold">{f.buddy === "on" ? "Yes" : "No"}.</strong> This is the parent’s own answer as it stands now. Krama can’t change it, either way.{buddySwitch(control).choice === "off" ? <span className="mt-1 block font-semibold">The Buddy is off for everyone now, so {f.child} doesn’t have it, whatever the answer.</span> : null}</Row>
          <Row name="The Wording"><p>The “Your Say” step of joining.</p><DraftNote className="mt-2 text-sm">{LAWYER}</DraftNote></Row>
        </dl>
      </Section>

      <Section title="Plan and Deleting">
        <dl className={panel}>
          <Row name="Plan">None. Plans aren’t open, and no price or free period is decided.</Row>
          <Row name="Deleting">{f.deleteAskedOn ? <><strong className="font-semibold">Asked for {dayAndAge(f.deleteAskedOn, view.today)}. Not done yet.</strong> The parent confirms it once more in the account, and then everything goes. Krama can’t do that for them.</> : "Not asked for. Only the parent can, in the account."}</Row>
        </dl>
      </Section>

      <Section title="What Krama Has Done Here">
        <HistoryList entries={control.entries.filter((e) => e.about === id)} empty="Nothing yet." onDone={setDone} />
      </Section>

      {asking === "code" ? (
        <ReasonDialog title="New-Password Code" label="Why Is It Needed?" action="Send the Code" onClose={close} onDone={(reason) => {
          const entry = act((c, today) => sendCode(c, id, f.emailHint, reason, today));
          setDone(entry ? { text: `Recorded: ${entry.after}.` } : null);
          close();
        }}>
          <p>The code goes to {f.emailHint}, the email we already have. It works once, for 10 minutes, and a code can’t be called back.</p>
          <OutlineNote>In this outline nothing is sent.</OutlineNote>
        </ReasonDialog>
      ) : null}
      {asking === "email" || asking === "mobile" ? (
        <ContactDialog which={asking} from={f[CONTACTS[asking].hint]} onClose={close} onDone={(to, reason) => {
          const entry = act((c, today) => correctContact(c, id, asking, f[CONTACTS[asking].hint], to, reason, today));
          setDone(entry ? { text: `Recorded. We wait for a code sent to ${to}.`, entry } : { text: "This was already being changed, in another tab." });
          close();
        }} />
      ) : null}
    </>
  );
}

function OutlineNote({ children }: { children: string }) {
  return <p className="rounded-2xl bg-saffron-100 px-4 py-3 text-sm text-saffron-900">{children}</p>;
}

function ContactDialog({ which, from, onDone, onClose }: { which: Contact; from: string; onDone: (to: string, reason: string) => void; onClose: () => void }) {
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const { form, problems, clear, check } = useProblems<"to" | "reason">();
  const email = which === "email";
  return (
    <Modal open onClose={onClose} title={email ? "Correct the Email" : "Correct the Mobile"} size="sm">
      <form
        ref={form}
        noValidate
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (check({ to: email ? (to.trim() ? emailProblem(to) : "Please write the new email.") : mobileProblem(to), reason: reasonProblem(reason) })) onDone(email ? hideEmail(to) : hideMobile(cleanMobile(to)!), reason);
        }}
      >
        <p className="leading-relaxed">Now: {from}. Nothing changes until the parent types in a code sent to the new one.</p>
        <OutlineNote>{email ? "Please make one up, such as asha@example.com. Nothing is sent." : "Please make one up, such as 98765 43210. Nothing is sent."}</OutlineNote>
        <Field label={email ? "New Email" : "New Mobile"} type={email ? "email" : "tel"} inputMode={email ? "email" : "tel"} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={254} value={to} problem={problems.to} onChange={(v) => {
          clear("to");
          setTo(v);
        }} />
        <Lines label="How Do You Know This Is the Parent?" hint={NO_NAMES} value={reason} problem={problems.reason} onChange={(v) => {
          clear("reason");
          setReason(v);
        }} />
        <Buttons action="Send a Code to the New One" onClose={onClose} />
      </form>
    </Modal>
  );
}
