import { Children, isValidElement } from "react";
import { FilePenLine } from "lucide-react";
import { cn } from "@/lib/utils";
import { Contents } from "./Contents";

/** The address of a part inside its page: "Who Can See It" is #who-can-see-it. */
const idOf = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * A page of plain words: its name in the night on the left, and the words on one
 * white block. A page of four parts or more lists them beside the block. The
 * list is made from the parts themselves, so it can't name one that isn't there.
 */
export function Page({ title, lead, draft, note, also, promises = false, children }: {
  title: string;
  lead: string;
  draft?: string;
  /** Said first, on the head of the block, and not one of the parts. */
  note?: React.ReactNode;
  /** One way on, under the name of the page. */
  also?: React.ReactNode;
  /** Few words in each part, so they are larger. */
  promises?: boolean;
  children: React.ReactNode;
}) {
  const parts = Children.toArray(children)
    .filter((child) => isValidElement<{ title: string }>(child) && child.type === Part)
    .map((child) => (child as React.ReactElement<{ title: string }>).props.title)
    .map((name) => ({ id: idOf(name), title: name }));
  return (
    <div className="on-ink k-night k-under-top k-read">
      <div className="k-row">
        <div className="k-read-side">
          <h1 className="k-read-title">{title}</h1>
          <p className="k-lead k-night-soft k-read-lead">{lead}</p>
          {draft ? <DraftNote className="mt-5 text-[0.9375rem]">{draft}</DraftNote> : null}
          {also ? <p className="k-read-also">{also}</p> : null}
          {parts.length > 3 ? <Contents of={title} parts={parts} /> : null}
        </div>
        <div className={cn("on-paper k-stand k-read-sheet", promises && "k-read-promises")}>
          {note ? <div className="k-read-note">{note}</div> : null}
          {children}
          <span aria-hidden className="k-stand-end" />
        </div>
      </div>
    </div>
  );
}

export const LAWYER = "Draft. Waiting for our lawyer.";

export function DraftNote({ children, className }: { children: string; className?: string }) {
  return (
    <p className={cn("flex w-fit items-start gap-2.5 rounded-2xl border border-saffron-300 bg-saffron-100 px-4 py-2.5 font-semibold text-saffron-900", className)}>
      <FilePenLine className="mt-1 h-4 w-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

export function Part({ title, children }: { title: string; children: React.ReactNode }) {
  const id = idOf(title);
  return (
    <section id={id} aria-labelledby={`${id}-name`} className="k-read-part">
      <h2 id={`${id}-name`}>{title}</h2>
      <div className="k-read-words">{children}</div>
    </section>
  );
}

export function Points({ children }: { children: React.ReactNode }) {
  return <ul className="k-read-points">{children}</ul>;
}

/** Something not settled yet, said plainly instead of guessed. */
export function Undecided({ children }: { children: React.ReactNode }) {
  return (
    <div className="k-undecided">
      <p className="font-bold">Not Decided Yet</p>
      <div className="mt-1">{children}</div>
    </div>
  );
}
