"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useHome } from "@/lib/store";

const REASONS = ["My Answer Is Right", "The Question Is Confusing", "There Is a Spelling or Picture Mistake", "Something Else"];

/** On every question, so a child can tell Krama that Krama is wrong. `given` is
 *  the answer they mean: the one just marked, or the one on the screen. */
export function ReportQuestion({ questionId, given, className }: { questionId: string; given: string | null; className?: string }) {
  const [open, setOpen] = useState(false);
  const { reports, report } = useHome();
  const done = reports.some((r) => r.questionId === questionId);
  return (
    <div className={className}>
      {done ? (
        <p role="status" className="inline-flex min-h-11 items-center px-3 text-sm font-semibold text-jade-700">Thank you. Krama will check this question.</p>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-content-subtle hover:bg-surface-sunken hover:text-content"
        >
          <Flag className="h-4 w-4" aria-hidden />
          This Doesn’t Look Right
        </button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="What Looks Wrong?" size="sm">
        <div className="grid gap-2.5">
          {REASONS.map((reason) => (
            <Button
              key={reason}
              variant="secondary"
              fullWidth
              onClick={() => {
                report(questionId, reason, given);
                setOpen(false);
              }}
            >
              {reason}
            </Button>
          ))}
        </div>
        <p className="mt-4 text-sm text-content-muted">Your mark does not change while Krama checks.</p>
      </Modal>
    </div>
  );
}
