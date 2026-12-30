"use client";

import { usePathname } from "next/navigation";
import { isWayIn } from "@/lib/publicPages";

/** Said above every public page while this is an outline. Where there is
 *  something to type, it says first that nothing typed is sent or kept. The
 *  strip goes when Krama Home opens. */
export function OutlineStrip() {
  const typing = isWayIn(usePathname());
  return (
    <aside aria-label="About This Outline" className="on-ink bg-brand-950 text-saffron-200">
      <p className="k-edge py-2 text-[0.8125rem] leading-snug">
        <strong className="font-semibold">This is an outline.</strong>{" "}
        {typing ? "Krama Home isn’t open yet, and nothing you type is sent or kept. Please don’t type real details." : "Krama Home isn’t open to families yet, and every page here is a draft."}
      </p>
    </aside>
  );
}
