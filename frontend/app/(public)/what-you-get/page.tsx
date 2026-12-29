import type { Metadata } from "next";
import { Page, Part, Points, Undecided } from "@/components/public/Prose";
import { StartButtons } from "@/components/public/StartButtons";
import { openNow } from "@/lib/openNow";

export const metadata: Metadata = { title: "What You Get" };

export default function WhatYouGet() {
  return (
    <Page title="What You Get" lead="One plan covers one child, one class and everything on this page.">
      <Part title="What Opens First">
        <p><strong className="font-semibold">{openNow()}.</strong> Every chapter of the school book, opened one by one as our academic expert signs each of them off.</p>
      </Part>
      <Part title="What Your Child Has">
        <Points>
          <li>A short lesson for each skill: one idea, one picture, one example.</li>
          <li>Practice with hints, and one question from daily life.</li>
          <li>Krama Buddy, in English or Hinglish, on every screen.</li>
          <li>A plan for the week that bends around days off and school tests.</li>
          <li>Two checks done alone, a week apart.</li>
        </Points>
      </Part>
      <Part title="What You Have">
        <Points>
          <li>A Proof Page for each skill your child has been checked on.</li>
          <li>The Sunday Page, with one question to ask at dinner.</li>
          <li>Every message between your child and the Buddy, to read whenever you like.</li>
          <li>Your child’s whole record, to download.</li>
        </Points>
      </Part>
      <Part title="What Isn’t Open Yet">
        <Points>
          <li>Any board, class or subject not named above.</li>
          <li>Notices on WhatsApp.</li>
        </Points>
        <p>We will not take money for any of these before they are open.</p>
      </Part>
      <Part title="The Price">
        <Undecided>
          <p>The price will be shown here, tax included, before anyone is asked to pay.</p>
        </Undecided>
      </Part>
      <StartButtons className="mt-10" />
    </Page>
  );
}
