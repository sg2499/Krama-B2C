import { BuddyFace, type BuddyMood } from "@/components/brand/Buddy";
import { cn } from "@/lib/utils";

/** The Buddy speaking inside a page. */
export function BuddySays({ mood = "ready", children, className }: { mood?: BuddyMood; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start gap-3", className)}>
      <BuddyFace mood={mood} className="h-12 w-12 sm:h-14 sm:w-14" />
      <div className="relative min-w-0 flex-1 rounded-3xl rounded-tl-md border border-saffron-200 bg-surface-accent px-4 py-3.5 leading-relaxed sm:px-5">
        <span className="sr-only">Krama Buddy says: </span>
        {children}
      </div>
    </div>
  );
}
