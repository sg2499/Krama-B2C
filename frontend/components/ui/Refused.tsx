import type { Refusal } from "@/lib/ask";
import { cn } from "@/lib/utils";

/** What the server said no to, in its own words. */
export function Refused({ refusal, className }: { refusal: Refusal | null; className?: string }) {
  return (
    <div role="alert" className={cn("empty:hidden", className)}>
      {refusal ? (
        <div className="rounded-2xl border border-coral-200 bg-coral-50 px-4 py-3 leading-relaxed text-coral-800">
          <p className="font-semibold">{refusal.message}</p>
          {refusal.code === "BROKEN" && refusal.reference ? <p className="mt-1 text-sm">Reference: {refusal.reference}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
