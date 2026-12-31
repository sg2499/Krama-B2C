import type { Metadata } from "next";
import { LogoMark } from "@/components/brand/Logo";
import { Sheet } from "@/components/control/Look";
import { ButtonLink } from "@/components/ui/Button";
import { PRODUCT_NAME } from "@/lib/brand";

export const metadata: Metadata = { title: { absolute: "Krama Control" } };

/** The door. It has no password boxes: a pretend lock protects nothing, and
 *  only teaches people to type passwords into one. */
export default function ControlDoor() {
  return (
    <main className="on-ink kc kc-out">
      <p className="kc-name">
        <LogoMark className="h-11 w-11" />
      </p>
      <section className="kc-page">
        <div className="kc-side">
          <h1 className="kc-title">Krama Control</h1>
          <p className="kc-lead">Where Krama looks after every family in {PRODUCT_NAME}. For the people who run it, not for children or parents.</p>
        </div>
        <Sheet>
          <div className="grid gap-4 leading-relaxed">
            <p><strong className="font-bold">This is an outline.</strong> The families are invented, and nothing leaves this browser.</p>
            <p><strong className="font-bold">There is no lock here,</strong> because nothing here is real. The real Krama Control has one, at control.home.zetta-metrics.com, and these pages move there one part at a time. No real family is ever in here.</p>
          </div>
          <ButtonLink href="/control/today" size="xl" className="mt-7 w-full sm:w-auto">Open Krama Control</ButtonLink>
        </Sheet>
      </section>
    </main>
  );
}
