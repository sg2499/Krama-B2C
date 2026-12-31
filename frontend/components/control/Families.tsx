"use client";

import { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { DraftNote, LAWYER } from "@/components/public/Prose";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, useProblems } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { BUDDY_NAME } from "@/lib/brand";
import { formatDay } from "@/lib/dates";
import { cleanMobile, emailProblem, mobileProblem } from "@/lib/join";
import { buddySwitch, correctContact, hideEmail, hideMobile, sendCode, standing, undo, type Contact } from "@/lib/control/record";
import { ago, ASK_WORDS, dayAndAge, findFamilies, type Family } from "@/lib/control/view";
import { CHILD } from "@/lib/sample/family";
import { useControl } from "./ControlStore";
import { HistoryList } from "./History";
import { Alone, Buttons, Cell, DoneNote, Empty, Fact, Facts, Go, Lines, Named, NO_NAMES, Note, Part, reasonProblem, ReasonDialog, Row, Table, Tag, Wide, type Done } from "./Parts";

export function FamilyList() {
  const { view } = useControl();
  const [typed, setTyped] = useState("");
  const found = findFamilies(view.families, typed);
  const isWaiting = (f: Family) => view.waiting.some((w) => w.family.id === f.id);
  return (
    <Wide
      title="Families"
      lead="Each family has one account, the child’s. A parent has no other one."
      beside={<Find label="Find a Family" hint="A child’s or parent’s first name" value={typed} onChange={setTyped} maxLength={60} />}
    >
      <p role="status" className="sr-only">{typed.trim() ? `${found.length} of ${view.families.length} families` : `${view.families.length} families`}</p>
      {found.length ? (
        <Table label="Families" heads={[{ name: "Child", total: found.length, of: typed.trim() ? view.families.length : undefined }, "Parent", "Joined", "Last Practised", ""]}>
          {found.map((f) => (
            <Row key={f.id}>
              <Named>
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Link href={`/control/families/${f.id}`} className="kc-whole font-bold">{f.child}</Link>
                  {isWaiting(f) ? <Tag tone="waiting">Waiting for Us</Tag> : null}
                  {f.deleteAskedOn ? <Tag>Asked to Be Deleted</Tag> : null}
                </span>
              </Named>
              <Cell label="Parent">{f.parent}</Cell>
              <Cell label="Joined">{formatDay(f.joinedOn)}</Cell>
              <Cell label="Last practised">{f.days.length ? capital(ago(f.days.at(-1)!, view.today)) : "Not begun"}</Cell>
              <Cell className="w-6"><Go /></Cell>
            </Row>
          ))}
        </Table>
      ) : <Empty className="pt-4">No family has a child or parent by that name. Try fewer letters.</Empty>}
      <Part title="Deleted">
        <ul className="mt-2 grid gap-2 leading-normal">
          {view.deleted.map((d) => (
            <li key={d.askedOn}>A parent asked on {formatDay(d.askedOn)}, and everything was deleted on {formatDay(d.doneOn)}. No name is kept.</li>
          ))}
        </ul>
      </Part>
    </Wide>
  );
}

/** One box to look something up, in the night at the end of the title's line. */
export function Find({ label, hint, value, onChange, maxLength }: { label: string; hint: string; value: string; onChange: (value: string) => void; maxLength: number }) {
  return (
    <label className="kc-find">
      <Search className="h-5 w-5 shrink-0" aria-hidden />
      <input aria-label={`${label}. ${hint}.`} placeholder={hint} value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={maxLength} />
    </label>
  );
}

const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

const CONTACTS = { email: { name: "Email", hint: "emailHint" }, mobile: { name: "Mobile", hint: "mobileHint" } } as const;

export function OneFamily({ id }: { id: string }) {
  const { view, control, act } = useControl();
  const [done, setDone] = useState<Done>(null);
  const [asking, setAsking] = useState<"code" | Contact | null>(null);
  const f = view.families.find((x) => x.id === id);
  if (!f) return <Alone title="No Family Here" ways={<ButtonLink href="/control/families" variant="gold" size="xl">Back to Families</ButtonLink>}>The address may be mistyped, or the family has been deleted.</Alone>;
  const ask = view.waiting.find((w) => w.family.id === id)?.ask;
  const code = standing(control, "send-code", id);
  const close = () => setAsking(null);
  /** What the parent asked for stands at the top, with its button. */
  const answers = { code: "Send a New-Password Code", email: "Correct the Email", mobile: "Correct the Mobile" } as const;
  return (
    <>
      <Wide title={`${f.child}’s Family`} lead={`${CHILD.board} ${CHILD.className}. Joined ${formatDay(f.joinedOn)}.`} up={{ href: "/control/families", name: "Families" }} notes={done ? <DoneNote done={done} onUndone={setDone} /> : null}>
        {ask ? (
          <div className="kc-asked">
            <p className="min-w-0 flex-1 basis-64"><strong className="font-bold">{f.parent} {ASK_WORDS[ask.kind]}.</strong> Asked {dayAndAge(ask.on, view.today)}.</p>
            <Button size="desk" onClick={() => setAsking(ask.kind)}>{answers[ask.kind]}</Button>
          </div>
        ) : null}
        {/* Two rows of two: what is long on one side never leaves a gap beside the other. */}
        <div className="kc-halves">
          <Part title="Contact">
            <Facts>
              <Fact name="Parent">{f.parent}</Fact>
              {(["email", "mobile"] as const).map((which) => {
                const change = standing(control, `correct-${which}`, id);
                return (
                  <Fact key={which} name={CONTACTS[which].name} action={change ? (
                    <Button variant="secondary" size="desk" onClick={() => {
                      act((c, today) => undo(c, change.id, today));
                      setDone({ text: `The change is cancelled. The ${which} stays as it was.` });
                    }}>Cancel the Change</Button>
                  ) : ask?.kind === which ? null : <Button variant="secondary" size="desk" onClick={() => setAsking(which)}>{answers[which]}</Button>}>
                    {f[CONTACTS[which].hint]}
                    {change ? <p className="mt-1"><strong className="font-bold">Waiting for the code we sent to {change.after}.</strong> Until it is typed in, we go on using the old one. In this outline nothing was sent, so it stays waiting.</p> : null}
                  </Fact>
                );
              })}
            </Facts>
          </Part>
          <Part title="What the Parent Agreed To">
            <Facts>
              <Fact name="The Account">Yes, on {formatDay(f.joinedOn)}. No account opens without it.</Fact>
              <Fact name={BUDDY_NAME}><strong className="font-bold">{f.buddy === "on" ? "Yes" : "No"}.</strong> This is the parent’s own answer as it stands now. Krama can’t change it, either way.{buddySwitch(control).choice === "off" ? <span className="mt-1 block font-bold">The Buddy is off for everyone now, so {f.child} doesn’t have it, whatever the answer.</span> : null}</Fact>
              <Fact name="The Wording"><p>The “Your Say” step of joining.</p><DraftNote className="mt-2 text-sm">{LAWYER}</DraftNote></Fact>
            </Facts>
          </Part>
          <Part title="Getting In">
            <Facts>
              <Fact name="Password">
                Krama can’t see it or choose it. We can only send the parent a code, and they choose a new one.
                {code ? <p className="mt-1 font-bold">{code.after}, {formatDay(code.on)}.</p> : null}
                {ask?.kind === "code" ? null : <div className="mt-3"><Button variant="secondary" size="desk" onClick={() => setAsking("code")}>{answers.code}</Button></div>}
              </Fact>
            </Facts>
          </Part>
          <Part title="Plan and Deleting">
            <Facts>
              <Fact name="Plan">None. Plans aren’t open, and no price or free period is decided.</Fact>
              <Fact name="Deleting">{f.deleteAskedOn ? <><strong className="font-bold">Asked for {dayAndAge(f.deleteAskedOn, view.today)}. Not done yet.</strong> The parent confirms it once more in the account, and then everything goes. Krama can’t do that for them.</> : "Not asked for. Only the parent can, in the account."}</Fact>
            </Facts>
          </Part>
        </div>
        <Part title="What Krama Has Done Here">
          <HistoryList entries={control.entries.filter((e) => e.about === id)} empty="Nothing yet." onDone={setDone} />
        </Part>
      </Wide>

      {asking === "code" ? (
        <ReasonDialog title="New-Password Code" label="Why Is It Needed?" action="Send the Code" onClose={close} onDone={(reason) => {
          const entry = act((c, today) => sendCode(c, id, f.emailHint, reason, today));
          setDone(entry ? { text: `Recorded: ${entry.after}.` } : null);
          close();
        }}>
          <p>The code goes to {f.emailHint}, the email we already have. It works once, for 10 minutes, and a code can’t be called back.</p>
          <Note>In this outline nothing is sent.</Note>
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

function ContactDialog({ which, from, onDone, onClose }: { which: Contact; from: string; onDone: (to: string, reason: string) => void; onClose: () => void }) {
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const { form, problems, clear, check } = useProblems<"to" | "reason">();
  const email = which === "email";
  return (
    <Modal open onClose={onClose} title={email ? "Correct the Email" : "Correct the Mobile"} look="home">
      <form
        ref={form}
        noValidate
        className="mt-1.5 grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (check({ to: email ? (to.trim() ? emailProblem(to) : "Please write the new email.") : mobileProblem(to), reason: reasonProblem(reason) })) onDone(email ? hideEmail(to) : hideMobile(cleanMobile(to)!), reason);
        }}
      >
        <p className="leading-relaxed">Now: {from}. Nothing changes until the parent types in a code sent to the new one.</p>
        <Note>{email ? "Please make one up, such as asha@example.com. Nothing is sent." : "Please make one up, such as 98765 43210. Nothing is sent."}</Note>
        <Field tall label={email ? "New Email" : "New Mobile"} type={email ? "email" : "tel"} inputMode={email ? "email" : "tel"} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={254} value={to} problem={problems.to} onChange={(v) => {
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
