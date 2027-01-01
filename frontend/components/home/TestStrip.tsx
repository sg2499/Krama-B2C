"use client";

import { useState } from "react";
import { FastForward, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Refused } from "@/components/ui/Refused";
import { useSending } from "@/components/ui/useSending";
import { testStrip, type Me } from "@/lib/home/child";
import { useChild } from "./Home";

/** Only a made-up child has this, and the server refuses it to anybody else. */
export function TestStrip() {
  const { me, call, refresh, covered } = useChild();
  const [open, setOpen] = useState(false);
  const { busy, refusal, setRefusal, send } = useSending();
  const press = async (path: string, body?: unknown) => {
    const answer = await send(() => call<Me>("POST", path, body));
    if (!answer?.ok) return;
    setOpen(false);
    await refresh();
  };
  return (
    <aside aria-label="Test Family" className="on-ink no-print bg-brand-950 text-saffron-200">
      <div className="k-edge flex min-h-11 items-center justify-between gap-3 text-[0.8125rem]">
        <p>{testStrip(me.today)}</p>
        <button
          type="button"
          onClick={() => {
            setRefusal(null);
            setOpen(true);
          }}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-2.5 font-semibold underline decoration-saffron-400 underline-offset-4 hover:bg-white/10"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
          Test Tools
        </button>
      </div>
      <Modal open={open && !covered} onClose={() => setOpen(false)} title="Test Tools" look="home">
        <p className="leading-normal text-content-muted">These are for trying Krama Home with a made-up child. A real child never sees them.</p>
        <div className="k-choices">
          <button type="button" disabled={busy} onClick={() => void press("/api/child/test/skip-ahead", { days: 1 })}>
            Skip Ahead 1 Day
            <FastForward className="h-5 w-5" aria-hidden />
          </button>
          <button type="button" disabled={busy} onClick={() => void press("/api/child/test/skip-ahead", { days: 7 })}>
            Skip Ahead 7 Days
            <FastForward className="h-5 w-5" aria-hidden />
          </button>
          <button type="button" disabled={busy} onClick={() => void press("/api/child/test/start-over")}>
            Start {me.firstName} Over
            <RotateCcw className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <Refused refusal={refusal} className="mt-4" />
      </Modal>
    </aside>
  );
}
