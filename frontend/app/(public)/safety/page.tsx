import type { Metadata } from "next";
import { Kept } from "@/components/public/Kept";
import { LAWYER, Page, Part, Points, Undecided } from "@/components/public/Prose";
import { Calls } from "@/components/shell/Calls";
import { WE_NEVER_ASK } from "@/lib/weKeep";

export const metadata: Metadata = { title: "Safety and Your Child’s Data" };

export default function Safety() {
  return (
    <Page
      title="Safety and Your Child’s Data"
      lead="What we keep, who can see it, and what the Buddy can and can’t do."
      draft={LAWYER}
      note={
        <>
          <h2>In This Outline</h2>
          <p>Nothing leaves this browser. There are no accounts, no server and no AI yet. The rest of this page describes the finished product.</p>
        </>
      }
    >
      <Part title="What We Keep, and Why">
        <Kept />
        <p>{WE_NEVER_ASK}</p>
      </Part>
      <Part title="Who Can See It">
        <p>You and your child, in the same account. At Krama, only the people who run the product, and they read a Buddy message when it has been flagged, or when a child may be in danger. The child’s name stays hidden until they write down why they need it, and what they write is kept.</p>
        <Undecided>
          <p>The companies that run our servers and the Buddy’s AI will be named here.</p>
        </Undecided>
      </Part>
      <Part title="What the Buddy Is">
        <Points>
          <li>It is an AI, not a person. It tells your child so when they first meet.</li>
          <li>It can make mistakes. It never marks an answer.</li>
          <li>It asks before it tells, and gives no help with the questions during a check.</li>
          <li>You can read every message, and your child knows that.</li>
          <li>You can say no to the Buddy when you join, or turn it off later. Lessons, practice, hints and checks still work.</li>
          <li>If something goes wrong with the Buddy, Krama can turn it off for everyone. Your own answer stays as you gave it.</li>
          <li>When it is turned off, the messages so far are kept for you to read, and deleted with the account.</li>
        </Points>
      </Part>
      <Part title="If a Child Says Something Worrying">
        <p>If a child writes that someone is hurting them, or that they want to hurt themselves, the Buddy stops the lesson talk. It shows two buttons at once: the Child Helpline on 1098, and 112 for danger right now.</p>
        <Calls small />
        <p>The same two buttons are on a page called Talk to Someone, in every child’s account, with the Buddy or without. There is nothing to type there, and Krama is not told that it was opened.</p>
        <Undecided>
          <p>Who at Krama is told, how quickly, and when a parent is told. We will settle this with our lawyer and write it here before any child joins.</p>
        </Undecided>
      </Part>
      <Part title="Deleting It">
        <p>Your child’s account has buttons to download the record, withdraw your consent and delete everything. Each needs a code sent to you, so a child can’t press them alone.</p>
        <Undecided>
          <p>How long we keep a record after you leave, and how we confirm that the person giving consent is an adult.</p>
        </Undecided>
      </Part>
    </Page>
  );
}
