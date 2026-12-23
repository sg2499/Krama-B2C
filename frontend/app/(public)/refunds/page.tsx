import type { Metadata } from "next";
import Link from "next/link";
import { LAWYER, Page, Part, Undecided } from "@/components/public/Prose";

export const metadata: Metadata = { title: "Refunds" };

export default function Refunds() {
  return (
    <Page title="Refunds" lead="How to ask for your money back, and what happens next." draft={LAWYER}>
      <Part title="How to Ask">
        <p>Open your child’s account, choose Plan and Payments, and press Ask for a Refund. A code comes to you, so a child can’t do it by accident. There is no phone call.</p>
      </Part>
      <Part title="What Stays Yours">
        <p>Your child’s record. You can download it before or after a refund.</p>
      </Part>
      <Part title="The Rule Itself">
        <Undecided>
          <p>How much comes back, up to which day, and how long the bank takes. It will be one sentence here, and the same sentence will be shown before you pay.</p>
        </Undecided>
      </Part>
      <p className="mt-10">
        <Link href="/money-promise" className="inline-flex min-h-11 items-center font-semibold text-content-brand underline underline-offset-4">Read Our Money Promise</Link>
      </p>
    </Page>
  );
}
