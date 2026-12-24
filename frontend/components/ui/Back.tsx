import Link from "next/link";
import { ChevronLeft } from "lucide-react";

/** The way back up: from a skill to its chapter, from a family to the list. */
export function Back({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="-ml-1.5 inline-flex min-h-11 items-center gap-1 rounded-full pr-3 font-medium text-content-muted hover:text-content-brand">
      <ChevronLeft className="h-5 w-5 shrink-0" aria-hidden />
      <span>{children}</span>
    </Link>
  );
}
