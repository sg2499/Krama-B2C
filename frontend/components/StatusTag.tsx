import { STATUS_NAME, type SkillStatus } from "@/lib/path";
import { cn } from "@/lib/utils";

const TONES: Record<SkillStatus, string> = {
  "not-started": "bg-surface-sunken text-content-subtle",
  learning: "bg-brand-100 text-brand-800",
  "not-yet": "bg-coral-100 text-coral-800",
  "proved-once": "bg-jade-100 text-jade-800",
  "ready-again": "bg-saffron-100 text-saffron-900",
  mastered: "bg-jade-600 text-white",
};

/** On a night page. The others are light enough as they are. */
const NIGHT: Partial<Record<SkillStatus, string>> = {
  "not-started": "bg-white/15 text-white",
  learning: "bg-white/15 text-white",
  mastered: "bg-jade-200 text-jade-900",
};

export function StatusTag({ status, onNight = false, className }: { status: SkillStatus; onNight?: boolean; className?: string }) {
  return <span className={cn("inline-flex h-7 shrink-0 items-center rounded-full px-3 text-xs font-semibold", (onNight && NIGHT[status]) || TONES[status], className)}>{STATUS_NAME[status]}</span>;
}
