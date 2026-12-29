"use client";

import { Button, ButtonLink } from "@/components/ui/Button";
import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { Field, useProblems } from "@/components/ui/Field";
import { BOARDS, CLASSES, isOpen, nameProblem, saveChild, setChild, stepHref } from "@/lib/join";
import { isOrAre, openNow } from "@/lib/openNow";
import { CHILD } from "@/lib/sample/family";
import { useJoin } from "./JoinProvider";
import { OutlineNote, Step, useMove } from "./Step";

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
        className="mt-8 grid gap-7"
        onSubmit={(e) => {
          e.preventDefault();
          if (!check({ firstName: typed ? nameProblem(firstName) : "Please write your child’s first name." }) || !isOpen(board, classNumber)) return;
          change(saveChild);
          move(stepHref("sign-in"));
        }}
      >
        <Field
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
        <ChoiceChips legend="Board" name="board" options={BOARDS.map((b) => ({ value: b, label: b }))} selected={board ? [board] : []} onToggle={(value) => change((s) => setChild(s, { board: value }))} />
        <ChoiceChips legend="Class" name="class" options={CLASSES.map((c) => ({ value: c, label: `Class ${c}` }))} selected={classNumber ? [classNumber] : []} onToggle={(value) => change((s) => setChild(s, { classNumber: value }))} />
        <div role="status">
          {closed ? (
            <div className="rounded-3xl border border-dashed border-line-field bg-surface p-5 leading-relaxed">
              <p className="font-semibold">{board} Class {classNumber} Isn’t Open Yet</p>
              <p className="mt-1.5 text-content-muted">Only {openNow()} {isOrAre()} open now. You can stop here, and nothing you typed is kept.</p>
              <ButtonLink href="/what-you-get" variant="secondary" className="mt-4">See What Is Open</ButtonLink>
            </div>
          ) : null}
        </div>
        {typed && typed !== CHILD.firstName ? <OutlineNote>only {CHILD.firstName}’s screens are built, so you will see her name after this.</OutlineNote> : null}
        <div className="flex flex-wrap items-center gap-3">
          {closed ? null : <Button type="submit" size="lg" variant="accent" className="w-full sm:w-auto">Go On</Button>}
          <ButtonLink href={stepHref("your-say")} variant="ghost" size="lg" className="w-full sm:w-auto">Back</ButtonLink>
        </div>
      </form>
    </Step>
  );
}
