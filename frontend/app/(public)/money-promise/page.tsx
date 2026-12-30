import type { Metadata } from "next";
import { Page, Part, Undecided } from "@/components/public/Prose";

export const metadata: Metadata = { title: "Our Money Promise" };

export default function MoneyPromise() {
  return (
    <Page title="Our Money Promise" lead="Paying should be plain, and leaving should be easy." draft="Draft. These become promises only when the price and the refund rule are settled." promises>
      <Part title="No Sales Calls">
        <p>Nobody rings you to sell. There are no call-back boxes, no countdowns and no offers that run out tonight.</p>
      </Part>
      <Part title="No Automatic Charge">
        <p>We never take a payment you didn’t start. When a plan ends, it ends, and you choose whether to take another.</p>
      </Part>
      <Part title="One Plan for Each Child">
        <p>Krama allows only one live plan for a child, so you can’t be charged twice for the same thing.</p>
      </Part>
      <Part title="Cancel and Ask for a Refund in the App">
        <p>Both are buttons in your child’s account, behind a code sent to you. You don’t have to ring anyone or explain yourself.</p>
      </Part>
      <Part title="Still Open">
        <Undecided>
          <p>The price, the free period, and the exact refund rule. The refund rule will be one sentence, shown before you pay.</p>
        </Undecided>
      </Part>
    </Page>
  );
}
