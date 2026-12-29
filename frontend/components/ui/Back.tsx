import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/** The way back up: from a skill to its chapter, from a family to the list. */
export function Back({ href, onNight = false, children }: { href: string; onNight?: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={cn("-ml-1.5 inline-flex min-h-11 items-center gap-1 rounded-full pr-3", onNight ? "font-semibold text-saffron-200 underline-offset-4 hover:underline" : "font-medium text-content-muted hover:text-content-brand")}
    >
      <ChevronLeft className="h-5 w-5 shrink-0" aria-hidden />
      <span>{children}</span>
    </Link>
  );
}
