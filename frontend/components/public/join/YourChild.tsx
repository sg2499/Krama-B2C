"use client";

import { Button, ButtonLink } from "@/components/ui/Button";
import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { Field, useProblems } from "@/components/ui/Field";
import { BOARDS, CLASSES, isOpen, nameProblem, saveChild, setChild, stepHref } from "@/lib/join";
import { isOrAre, openNow } from "@/lib/openNow";
import { CHILD } from "@/lib/sample/family";
import { useJoin } from "./JoinProvider";
import { BACK, OutlineNote, Step, TextLink, useMove } from "./Step";

export function YourChild() {
  const { j, change } = useJoin();
  const move = useMove();
  const { form, problems, clear, check } = useProblems<"firstName">();
  const { firstName, board, classNumber } = j.child;
  const closed = board !== null && classNumber !== null && !isOpen(board, classNumber);
  const typed = firstName.trim();
  return (
    <Step step="your-child" title="About Your Child" lead="Three things, and nothing more: a first name, the board and the class.">
      <form
        ref={form}
        noValidate
        className="k-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!check({ firstName: typed ? nameProblem(firstName) : "Please write your child’s first name." }) || !isOpen(board, classNumber)) return;
          change(saveChild);
          move(stepHref("sign-in"));
        }}
      >
        <Field
          tall
          label="Child’s First Name"
          hint="What Krama Home will call them. Please leave out the surname."
          autoComplete="off"
          value={firstName}
          onChange={(value) => {
            clear("firstName");
            change((s) => setChild(s, { firstName: value }));
          }}
          problem={problems.firstName}
        />
        <ChoiceChips look="pick" legend="Board" name="board" options={BOARDS.map((b) => ({ value: b, label: b }))} selected={board ? [board] : []} onToggle={(value) => change((s) => setChild(s, { board: value }))} />
        <ChoiceChips look="pick" legend="Class" name="class" options={CLASSES.map((c) => ({ value: c, label: String(c), say: `Class ${c}` }))} selected={classNumber ? [classNumber] : []} onToggle={(value) => change((s) => setChild(s, { classNumber: value }))} />
        <div role="status" className="empty:absolute">
          {closed ? (
            <div className="rounded-[18px] bg-saffron-100 px-5 py-4 leading-relaxed">
              <p className="font-bold">{board} Class {classNumber} Isn’t Open Yet</p>
              <p className="mt-1">Only {openNow()} {isOrAre()} open now. You can stop here, and nothing you typed is kept.</p>
              <TextLink href="/what-you-get">See What Is Open</TextLink>
            </div>
          ) : null}
        </div>
        <div className="k-go">
          {closed ? null : <Button type="submit" size="xl">Go On</Button>}
          <ButtonLink href={stepHref("your-say")} variant="tinted" size="xl" className={BACK}>Back</ButtonLink>
        </div>
        {typed && typed !== CHILD.firstName ? <OutlineNote>only {CHILD.firstName}’s screens are built, so you will see her name after this.</OutlineNote> : null}
      </form>
    </Step>
  );
}
