import type { Metadata } from "next";
import Link from "next/link";
import { LAWYER, Page, Part, Points, Undecided } from "@/components/public/Prose";
import { COMPANY_NAME } from "@/lib/brand";

export const metadata: Metadata = { title: "Privacy Notice" };

export default function Privacy() {
  return (
    <Page title="Privacy Notice" lead="The formal page. The plain one is Safety and Your Child’s Data, and the two must always agree." draft={LAWYER}>
      <Part title="Who We Are">
        <p>Krama Home is made by {COMPANY_NAME}. The company’s full name, address and the person to write to will be here.</p>
      </Part>
      <Part title="What We Collect">
        <Points>
          <li>From the parent: name, email and mobile, and a record of consent.</li>
          <li>About the child: first name, board and class, a sign-in name, and a password that is scrambled before it is stored, so that nobody can read it.</li>
          <li>From using Krama Home: answers, help used, questions reported, dates, and messages with the Buddy if you allow it.</li>
        </Points>
      </Part>
      <Part title="Why We Use It">
        <p>To run the account, plan the child’s practice, mark answers, show proof to the parent, and keep children safe. Not for advertising, and never to sell.</p>
      </Part>
      <Part title="Consent">
        <p>A parent gives consent before a child’s account opens. The account and the Buddy are asked about separately, and the Buddy can be refused, or turned off later. Consent can be withdrawn in the account at any time.</p>
      </Part>
      <Part title="What You Can Ask For">
        <p>To see the record, correct it, download it, or have it deleted.</p>
      </Part>
      <Part title="For the Lawyer to Settle">
        <Undecided>
          <p>How we confirm that a parent is an adult. How long each thing is kept. Which companies handle data for us, and where. What we do if data is lost or seen by the wrong person. How to complain.</p>
        </Undecided>
      </Part>
      <p className="mt-10">
        <Link href="/safety" className="inline-flex min-h-11 items-center font-semibold text-content-brand underline underline-offset-4">Read the Plain Page</Link>
      </p>
    </Page>
  );
}
