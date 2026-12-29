import type { Metadata } from "next";
import { LAWYER, Page, Part, Points, Undecided } from "@/components/public/Prose";

export const metadata: Metadata = { title: "Terms" };

export default function Terms() {
  return (
    <Page title="Terms" lead="What you can expect from us, and what we ask of you." draft={LAWYER}>
      <Part title="Who the Account Belongs To">
        <p>A parent sets up the account and agrees to these terms. The child uses it. One account is for one child.</p>
      </Part>
      <Part title="What Krama Home Is">
        <Points>
          <li>Learning and practice at home, beside school. It is not a school, and its results are not school marks.</li>
          <li>Questions are approved by a person before a child sees them.</li>
          <li>The Buddy is an AI. It can be wrong, and it never marks an answer.</li>
        </Points>
      </Part>
      <Part title="What We Ask of You">
        <Points>
          <li>Keep the sign-in name and password within the family.</li>
          <li>Let your child do the checks alone. Otherwise the Proof Page proves nothing.</li>
          <li>Don’t copy the lessons or questions for sale or for others to use.</li>
        </Points>
      </Part>
      <Part title="Ending It">
        <p>You can stop at any time, in the account. If we ever close Krama Home, you can still download your child’s record first.</p>
      </Part>
      <Part title="For the Lawyer to Settle">
        <Undecided>
          <p>Payment and tax wording. What we are responsible for when something goes wrong. How these terms can change. Which courts apply.</p>
        </Undecided>
      </Part>
    </Page>
  );
}
