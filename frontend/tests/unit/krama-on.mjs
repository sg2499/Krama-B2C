// The Buddy's own tests are about the Buddy, so Krama has it on in them. What
// happens when Krama has it off is in for-everyone.test.mjs.
import { buddyForEveryone } from "../../.test-build/lib/forEveryone.mjs";
import * as home from "../../.test-build/lib/home.mjs";
import * as talk from "../../.test-build/lib/talk.mjs";

const ON = buddyForEveryone(null);
export const hasBuddy = (s) => talk.hasBuddy(s, ON);
export const sayTo = (s, text, today) => talk.sayTo(s, text, today, ON);
export const explainTo = (s, skillId, text, today) => {
  const { said, keep } = talk.explainTo(s, skillId, text, today, ON);
  return { said, keep: (now) => keep(now, ON) };
};
export const helloDue = (s) => home.helloDue(s, ON);
export const helloFirst = (s, path) => home.helloFirst(s, path, ON);
export const helloWaits = (s) => home.helloWaits(s, ON);
export const meetBuddy = (s) => home.meetBuddy(s, true);
