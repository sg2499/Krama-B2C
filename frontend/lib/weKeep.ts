/** What Krama Home keeps about a family, and why. The consent step and the
 *  Safety page both read this list, so a parent can't agree to one thing and
 *  read another. The Privacy Notice says the same in its own words, and a unit
 *  test holds the two together. */
export const WE_KEEP: readonly { what: string; why: string }[] = [
  { what: "Your name, email and mobile,", why: "to send you codes and the Sunday Page." },
  { what: "Your child’s first name, board and class,", why: "to open the right course." },
  { what: "Your child’s sign-in name and password,", why: "to let your child in. The password is scrambled before it is stored, so nobody can read it, us included." },
  { what: "Answers, hints used and dates,", why: "to plan the next step and build the Proof Page." },
  { what: "Messages with the Buddy, if you allow the Buddy,", why: "so that you can read them and we can check them." },
  { what: "What you agreed to, and when,", why: "so that both of us can look it up." },
];
export const WE_NEVER_ASK = "We don’t ask for your child’s surname, photo, school, address or location. There are no advertisements.";
