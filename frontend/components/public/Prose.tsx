import { Children, isValidElement } from "react";
import { FilePenLine } from "lucide-react";
import { cn } from "@/lib/utils";
import { Contents } from "./Contents";

/** The address of a part inside its page: "Who Can See It" is #who-can-see-it. */
const idOf = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * A page of plain words: its name and one line about it, then the words on one
 * white sheet with the same two edges. A page of four parts or more lists them in
 * a pale pane of that sheet. The list is made from the parts themselves, so it
 * can't name one that isn't there.
 */
export function Page({ title, lead, draft, note, promises = false, children }: {
  title: string;
  lead: React.ReactNode;
  draft?: string;
  /** Said first, across the head of the sheet, and not one of the parts. */
  note?: React.ReactNode;
  /** Few words in each part, so they are larger. */
  promises?: boolean;
  children: React.ReactNode;
}) {
  const parts = Children.toArray(children)
    .filter((child) => isValidElement<{ title: string }>(child) && child.type === Part)
    .map((child) => (child as React.ReactElement<{ title: string }>).props.title)
    .map((name) => ({ id: idOf(name), title: name }));
  const listed = parts.length > 3;
  return (
    <div className="on-ink k-night k-under-top k-read">
      <div className="k-edge">
        <Heading title={title} lead={lead}>{draft ? <DraftNote>{draft}</DraftNote> : null}</Heading>
        <div className={cn("on-paper k-flat", listed && "k-read-listed", promises && "k-read-promises")}>
          {note ? <div className="k-read-note">{note}</div> : null}
          {listed ? <Contents of={title} parts={parts} /> : null}
          <div className="k-read-body">{children}</div>
        </div>
      </div>
    </div>
  );
}

/** The name of a page and one line about it, over the sheet that holds the rest. */
export function Heading({ title, lead, children }: { title: string; lead?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="k-heading">
      <div className="min-w-0">
        <h1>{title}</h1>
        {lead ? <p className="k-night-soft">{lead}</p> : null}
      </div>
      {children}
    </header>
  );
}

export const LAWYER = "Draft. Waiting for our lawyer.";

export function DraftNote({ children, className }: { children: string; className?: string }) {
  return (
    <p className={cn("k-draft", className)}>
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
