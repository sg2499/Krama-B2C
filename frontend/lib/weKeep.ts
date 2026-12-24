/** What Krama Home keeps about a family, and why. The consent step and the
 *  Safety page both read this list, so a parent can't agree to one thing and
 *  read another. The Privacy Notice says the same in its own words, and a unit
 *  test holds the two together. */
export const WE_KEEP: readonly { what: string; why: string }[] = [
  { what: "Your name, email and mobile,", why: "to send you codes and the Sunday Page." },
  { what: "Your child’s first name, board and class,", why: "to open the right course." },
  { what: "Your child’s sign-in name and password,", why: "to let your child in. The password is scrambled before it is stored, so nobody can read it, us included." },
  { what: "Answers, hints used, questions your child reports, and dates,", why: "to plan the next step, build the Proof Page and correct our mistakes." },
  { what: "Messages with the Buddy, if you allow the Buddy,", why: "so that you can read them and we can check them." },
  { what: "What you agreed to, and when,", why: "so that both of us can look it up." },
];
export const WE_NEVER_ASK = "We don’t ask for your child’s surname, photo, school, address or location. There are no advertisements.";

/** What a parent is told before they say yes to the Buddy: when joining, and
 *  again whenever it is turned on in the account. */
export const BUDDY_FACTS: readonly string[] = [
  "It is an AI your child can write to. It can make mistakes, and it never marks an answer.",
  "What your child writes is kept. You can read all of it, and your child is told so.",
  "Someone at Krama reads what is flagged or shows danger.",
  "If a child writes that they are being hurt, it shows buttons to call 1098 and 112.",
];
