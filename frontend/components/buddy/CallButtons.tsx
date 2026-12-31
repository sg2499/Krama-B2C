import { Phone } from "lucide-react";
import { cn } from "@/lib/utils";

/** The helplines, one tap from a call. 1098 comes first because it is the one
 *  for children. */
export function CallButtons({ numbers, onNight = false, className }: { numbers: readonly string[]; onNight?: boolean; className?: string }) {
  if (numbers.length === 0) return null;
  return (
    <div role="group" aria-label="Call for Help" className={cn("flex flex-wrap gap-2", className)}>
      {numbers.map((number, index) => (
        <a
          key={number}
          href={`tel:${number}`}
          className={cn(
            "inline-flex items-center gap-2 border font-semibold",
            onNight ? cn("k-call", index === 0 && "k-call-first") : cn("min-h-11 rounded-full border-brand-700 px-5", index === 0 ? "bg-brand-700 text-white hover:bg-brand-800" : "bg-surface text-brand-700 hover:bg-surface-brand"),
          )}
        >
          <Phone className="h-4 w-4" aria-hidden />
          Call {number}
        </a>
      ))}
    </div>
  );
}

/** The same numbers as blocks, the largest things in the Buddy's window. The one
 *  the Buddy named first stands first, in gold. */
export function CallBlocks({ numbers }: { numbers: readonly string[] }) {
  if (numbers.length === 0) return null;
  return (
    <div role="group" aria-label="Call for Help" className="k-window-calls">
      {numbers.map((number, i) => (
        <a key={number} href={`tel:${number}`} className={cn("k-stand k-window-call", i === 0 && "k-stand-gold")}>
          <span className="k-window-call-word">
            <Phone className="h-4 w-4" aria-hidden />
            Call
          </span>{" "}
          <span className="k-window-call-number">{number}</span>
          {i === numbers.length - 1 ? <span aria-hidden className="k-stand-end" /> : null}
        </a>
      ))}
    </div>
  );
}
