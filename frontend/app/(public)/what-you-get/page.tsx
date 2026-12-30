import type { Metadata } from "next";
import { LastWord } from "@/components/public/LastWord";
import { Undecided } from "@/components/public/Prose";
import { openNow } from "@/lib/openNow";

export const metadata: Metadata = { title: "What You Get" };

const CHILD_HAS = [
  "A short lesson for each skill: one idea, one picture, one example.",
  "Practice with hints, and one question from daily life.",
  "Krama Buddy, in English or Hinglish, on every screen.",
  "A plan for the week that bends around days off and school tests.",
  "Two checks done alone, a week apart.",
];
const YOU_HAVE = [
  "A Proof Page for each skill your child has been checked on.",
  "The Sunday Page, with one question to ask at dinner.",
  "Every message between your child and the Buddy, to read whenever you like.",
  "Your child’s whole record, to download.",
];
const NOT_YET = ["Any board, class or subject not named above.", "Notices on WhatsApp."];

const list = (lines: string[]) => (
  <ul className="k-lines">
    {lines.map((line) => <li key={line}>{line}</li>)}
  </ul>
);

export default function WhatYouGet() {
  return (
    <>
      <div className="on-ink k-night k-under-top k-get">
        <div className="k-row">
          <div className="k-get-side">
            <h1 className="k-how-title">What You Get</h1>
            <p className="k-lead k-night-soft k-read-lead">One plan covers one child, one class and everything on this page.</p>
            <section aria-labelledby="first" className="k-get-first">
              <h2 id="first">What Opens First</h2>
              <strong>{openNow()}.</strong>
              <p>Every chapter of the school book, opened one by one as our academic expert signs each of them off.</p>
            </section>
          </div>
          <div className="on-paper k-get-two">
            <section aria-labelledby="child" className="k-stand">
              <h2 id="child">What Your Child Has</h2>
              {list(CHILD_HAS)}
              <span aria-hidden className="k-stand-end" />
            </section>
            <section aria-labelledby="parent" className="k-stand k-stand-gold">
              <h2 id="parent">What You Have</h2>
              {list(YOU_HAVE)}
              <span aria-hidden className="k-stand-end" />
            </section>
          </div>
        </div>
      </div>
      <div className="k-paper k-not-yet">
        <div className="k-row">
          <section aria-labelledby="closed">
            <h2 id="closed" className="k-paper-title">What Isn’t Open Yet</h2>
            {list(NOT_YET)}
            <p>We will not take money for any of these before they are open.</p>
          </section>
          <section aria-labelledby="price">
            <h2 id="price" className="k-paper-title">The Price</h2>
            <Undecided>
              <p>The price will be shown here, tax included, before anyone is asked to pay.</p>
            </Undecided>
          </section>
        </div>
      </div>
      <LastWord />
    </>
  );
}
