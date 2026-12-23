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

export function StatusTag({ status, className }: { status: SkillStatus; className?: string }) {
  return <span className={cn("inline-flex h-7 shrink-0 items-center rounded-full px-3 text-xs font-semibold", TONES[status], className)}>{STATUS_NAME[status]}</span>;
}
