import type { Metadata } from "next";
import { LogoMark } from "@/components/brand/Logo";
import { ButtonLink } from "@/components/ui/Button";
import { PRODUCT_NAME } from "@/lib/brand";

export const metadata: Metadata = { title: { absolute: "Krama Control" } };

/** The door. It has no password boxes: a pretend lock protects nothing, and
 *  only teaches people to type passwords into one. */
export default function ControlDoor() {
  return (
    <main className="on-ink flex min-h-dvh items-center bg-brand-950 px-6 py-12 text-white">
      <div className="mx-auto w-full max-w-7xl">
        <LogoMark className="h-14 w-14" />
        <h1 className="mt-6 font-display text-display-lg font-semibold sm:text-display-xl">Krama Control</h1>
        <p className="mt-4 text-lg leading-relaxed text-white/85">Where Krama looks after every family in {PRODUCT_NAME}. For the people who run it, not for children or parents.</p>
        <div className="mt-8 grid gap-3 border-t border-white/20 pt-6 leading-relaxed text-white/85">
          <p><strong className="font-semibold text-white">This is an outline.</strong> The families are invented, and nothing leaves this browser.</p>
          <p><strong className="font-semibold text-white">There is no lock here,</strong> because nothing here is real. The real Krama Control has one, at control.home.zetta-metrics.com, and these pages move there one part at a time. No real family is ever in here.</p>
        </div>
        <ButtonLink href="/control/today" variant="accent" size="lg" className="mt-8 w-full sm:w-auto">Open Krama Control</ButtonLink>
      </div>
    </main>
  );
}
