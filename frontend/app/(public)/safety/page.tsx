import type { Metadata } from "next";
import { LAWYER, Page, Part, Points, Undecided } from "@/components/public/Prose";

export const metadata: Metadata = { title: "Safety and Your Child’s Data" };

export default function Safety() {
  return (
    <Page title="Safety and Your Child’s Data" lead="What we keep, who can see it, and what the Buddy can and can’t do." draft={LAWYER}>
      <Part title="In This Outline">
        <p>Nothing leaves this browser. There are no accounts, no server and no AI yet. The rest of this page describes the finished product.</p>
      </Part>
      <Part title="What We Keep, and Why">
        <Points>
          <li><strong className="font-semibold">Your name, email and mobile,</strong> to send you codes and the Sunday Page.</li>
          <li><strong className="font-semibold">Your child’s first name, board and class,</strong> to open the right course.</li>
          <li><strong className="font-semibold">Answers, hints used and dates,</strong> to plan the next step and build the Proof Page.</li>
          <li><strong className="font-semibold">Messages with the Buddy,</strong> so that you can read them and we can check them.</li>
          <li><strong className="font-semibold">What you agreed to, and when.</strong></li>
        </Points>
        <p>We don’t ask for your child’s surname, photo, school, address or location. There are no advertisements.</p>
      </Part>
      <Part title="Who Can See It">
        <p>You and your child, in the same account. At Krama, only the people who run the product, and they look at a Buddy message when it has been flagged.</p>
        <Undecided>
          <p>The companies that run our servers and the Buddy’s AI will be named here.</p>
        </Undecided>
      </Part>
      <Part title="What the Buddy Is">
        <Points>
          <li>It is an AI, not a person. It tells your child so when they first meet.</li>
          <li>It can make mistakes. It never marks an answer.</li>
          <li>It asks before it tells, and gives no Maths help during a check.</li>
          <li>You can read every message, and your child knows that.</li>
          <li>You can say no to the Buddy. Lessons, practice, hints and checks still work.</li>
        </Points>
      </Part>
      <Part title="If a Child Says Something Worrying">
        <p>If a child writes that someone is hurting them, or that they want to hurt themselves, the Buddy stops the lesson talk. It shows two buttons at once: Childline on 1098, and 112 for danger right now.</p>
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
