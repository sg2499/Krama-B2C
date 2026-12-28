"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { FastForward, RotateCcw, SlidersHorizontal, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { formatDayLong } from "@/lib/dates";
import { isWhole } from "@/lib/places";
import { SAMPLE_PARENT_CODE } from "@/lib/sample/family";
import { useHome } from "@/lib/store";
import { cn } from "@/lib/utils";

/** The strip that says this is an outline, and the controls for walking it.
 *  The whole strip goes when real accounts arrive in H3. */
export function SampleBar() {
  const [open, setOpen] = useState(false);
  const { today, skipDays, restartSkill, startOver } = useHome();
  const router = useRouter();
  const path = usePathname();
  const then = (action: () => void, to: string) => () => {
    action();
    setOpen(false);
    if (path !== to) router.push(to);
  };
  return (
    <aside aria-label="About This Outline" className="on-ink no-print bg-brand-950 text-saffron-200">
      <div className={cn("flex min-h-10 items-center justify-between gap-3 py-1.5 text-[0.8125rem]", isWhole(path) ? "k-edge" : "mx-auto max-w-5xl px-4 sm:px-6")}>
        <p>
          <span className="font-semibold">Outline with sample data.</span>{" "}
          <span className="hidden sm:inline">Nothing is saved outside this browser. Questions and replies are drafts.</span>
        </p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full px-2.5 font-semibold underline decoration-saffron-400 underline-offset-4 hover:bg-white/10"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
          Sample Controls
        </button>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Sample Controls" size="sm">
        <p className="text-sm leading-relaxed text-content-muted">
          In this outline today is <strong className="text-content">{formatDayLong(today)}</strong>. Use these to walk the whole path in one sitting.
        </p>
        <div className="mt-5 grid gap-3">
          <Button variant="secondary" fullWidth leadingIcon={<FastForward className="h-4 w-4" />} onClick={then(() => skipDays(7), "/today")}>
            Skip Ahead 7 Days
          </Button>
          <Button variant="secondary" fullWidth leadingIcon={<RotateCcw className="h-4 w-4" />} onClick={then(restartSkill, "/today")}>
            Restart Equivalent Fractions
          </Button>
          <Button variant="secondary" fullWidth leadingIcon={<Trash2 className="h-4 w-4" />} onClick={then(startOver, "/welcome")}>
            Start the Outline Over
          </Button>
        </div>
        <p className="mt-5 text-sm text-content-muted">
          The sample Parent Code is <strong className="font-semibold tabular-nums text-content">{SAMPLE_PARENT_CODE}</strong>.
        </p>
      </Modal>
    </aside>
  );
}
