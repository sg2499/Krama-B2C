import { FilePenLine } from "lucide-react";
import { cn } from "@/lib/utils";

/** The parts a page of plain words is made of. */
export function Page({ title, lead, draft, children }: { title: string; lead: string; draft?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="font-display text-display-md font-semibold sm:text-display-xl">{title}</h1>
      <p className="mt-4 text-lg leading-relaxed text-content-muted sm:text-xl sm:leading-relaxed">{lead}</p>
      {draft ? <DraftNote className="mt-6">{draft}</DraftNote> : null}
      {children}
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

export function Part({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("mt-10 border-t border-line-strong pt-7 sm:mt-12", className)}>
      <h2 className="font-display text-display-sm font-semibold">{title}</h2>
      <div className="mt-3 grid gap-3 leading-relaxed sm:text-lg sm:leading-relaxed">{children}</div>
    </section>
  );
}

export function Points({ children }: { children: React.ReactNode }) {
  return <ul className="grid list-disc gap-2.5 pl-5 marker:text-saffron-600">{children}</ul>;
}

/** Something not settled yet, said plainly instead of guessed. */
export function Undecided({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-line-field bg-surface p-5">
      <p className="font-semibold">Not Decided Yet</p>
      <div className="mt-1.5 grid gap-2 text-content-muted">{children}</div>
    </div>
  );
}
