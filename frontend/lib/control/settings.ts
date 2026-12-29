import { FOLLOW_UP_DAYS, MINUTES, QUIET_MINUTES, STEP_SIZE } from "../path";
import { CHILD } from "../sample/family";
import { AWAY } from "../today";
import { INVENTED_CHAPTERS, chapterSetting, realChapters } from "./course";
import { forEveryone, trialOf, type Control, type Entry, type Setting } from "./record";

/**
 * Everything Krama can change for every family, besides the Buddy's switch.
 * What each one is now comes from the same constant the child's screens use,
 * so this page can't say one number while a child sees another.
 */
const listed = (xs: readonly number[]) => (xs.length < 2 ? String(xs[0]) : `${xs.slice(0, -1).join(", ")} or ${xs.at(-1)}`);
const minutes = (xs: readonly number[]) => `${listed(xs)} Minutes`;
const questions = (n: number) => `${n} Questions`;
const quiet = (n: number) => `After ${n} ${n === 1 ? "Minute" : "Minutes"}`;
const days = (n: number) => `${n} Days`;

export const PRACTICE: Setting = {
  id: "practice",
  name: "Practice Questions in Each Skill",
  line: "How many a child does with help near, before the question from daily life.",
  options: [2, 3, 4, 5].map(questions),
  start: questions(STEP_SIZE.practise),
  also: ["Courses counts again, because each skill then needs more or fewer questions.", "The home page and some of the Buddy’s lines say three."],
};
export const PATH_SETTINGS: readonly Setting[] = [
  PRACTICE,
  {
    id: "minutes",
    name: "Minutes a Parent Can Choose",
    line: "The choices for one day’s work.",
    options: [[10, 15], MINUTES, [10, 15, 20, 30]].map(minutes),
    start: minutes(MINUTES),
    also: ["The home page, How It Works and Help name the choices."],
  },
  {
    id: "quiet",
    name: "When the Buddy Speaks After Quiet",
    line: "One quiet word when a child has given no answer for a while. It never comes in a check.",
    options: [...[1, 2, 3].map(quiet), "Never"],
    start: quiet(QUIET_MINUTES),
  },
  {
    id: "away",
    name: "Days Away Before “Welcome Back”",
    line: "After this many days the Buddy says hello again. It never asks why.",
    options: [2, 3, 5, 7].map(days),
    start: days(AWAY),
  },
];

export const NO_LIMIT = "No Limit";
export const BUDDY_LIMIT: Setting = {
  id: "buddy-limit",
  name: "Messages a Child Can Send in a Day",
  line: "When it is reached the Buddy says so, and lessons go on without it. A message that shows danger is always answered, whatever the limit.",
  options: [NO_LIMIT, ...[10, 20, 30, 40].map((n) => `${n} Messages`)],
  start: NO_LIMIT,
  also: ["Parents and children have to be told that there is a limit."],
};

export type Notice = { id: string; name: string; when: string; subject: string; body: string; /** One that a parent may do without. */ setting?: Setting };
const SENT = ["Sent", "Not Sent"] as const;
const mayStop = (id: string, name: string): Setting => ({ id: `notice-${id}`, name, line: "Every other notice is always sent, because a parent needs it.", options: SENT, start: SENT[0] });
/** Every message a parent can get. Drafts, and nothing is sent in the outline.
 *  None has in it what a child writes to the Buddy. */
export const NOTICES: readonly Notice[] = [
  { id: "confirm", name: "Confirm Your Email", when: "When a parent joins", subject: "Your Krama Home code", body: "Your code is ••••••. It works once, for 10 minutes. If you didn’t ask for it, you can leave this email alone." },
  { id: "agreed", name: "What You Agreed To", when: "When the account opens", subject: "What you agreed to, for your records", body: `${CHILD.firstName}’s account is open. This is a copy of what you said yes to and what you said no to, with the date. You can change your answers in the account at any time.` },
  { id: "parent-code", name: "Parent Code", when: "When something in the account needs a parent", subject: "Your Parent Code", body: "Your Parent Code is ••••••. It works once, for 10 minutes, and only for what was asked for. If that wasn’t you, don’t share it. Nothing changes without it." },
  { id: "password", name: "New Password", when: "When the password is forgotten", subject: "Choose a new password", body: `Your code is ••••••. It works once, for 10 minutes, and lets you choose a new password for ${CHILD.firstName}. Nobody at Krama will ever ask you for it.` },
  { id: "contact", name: "Your Contact Has Changed", when: "When the email or mobile changes, sent to the old one too", subject: "Your contact for Krama Home has changed", body: `The contact for ${CHILD.firstName}’s account was changed today. If that wasn’t you, please tell us at once.` },
  { id: "record", name: "The Record Is Ready", when: "When a parent asks to download it", subject: `${CHILD.firstName}’s record is ready`, body: "Here is the link to every answer, check and Proof Page, in one file." },
  { id: "deleted", name: "The Account Is Deleted", when: "When everything has gone", subject: `${CHILD.firstName}’s account is deleted`, body: "The account and everything in it are deleted. This is the last message you will get from us." },
  { id: "sunday", name: "The Sunday Page Is Ready", when: "On Sundays", subject: `${CHILD.firstName}’s Sunday Page`, body: `${CHILD.firstName}’s week is ready to read. It takes about two minutes. The answer to the question to ask at dinner, and what to listen for, comes here and not on the page, because ${CHILD.firstName} reads that too: ••••••.`, setting: mayStop("sunday", "The Sunday Page Is Ready") },
  { id: "plan", name: "A Plan Is About to End", when: "Before a plan’s last day", subject: `${CHILD.firstName}’s plan is about to end`, body: "Nothing will be charged. When the plan ends, it ends, and you choose whether to take another.", setting: mayStop("plan", "A Plan Is About to End") },
];

/** What a parent may be told on WhatsApp one day. Each is about how the child is
 *  doing, so none of it is sent before the lawyer has answered. */
export const LATER_ON_WHATSAPP: readonly { name: string; line: string }[] = [
  { name: "A Skill Is Finished", line: "When every step of a skill is done." },
  { name: "A Check Is Passed", line: "When the check done alone is passed." },
  { name: "The Second Check Is Due", line: "On the day it opens, about a week after the first." },
];

/** Every setting there is, and where it is changed. */
export function everySetting(): { setting: Setting; href: string }[] {
  const on = (page: string) => (setting: Setting) => ({ setting, href: `/control/${page}#${setting.id}` });
  return [
    ...[...realChapters(STEP_SIZE.practise), ...INVENTED_CHAPTERS].map(chapterSetting).map(on("learning/courses")),
    ...PATH_SETTINGS.map(on("learning/path")),
    on("settings/buddy")(BUDDY_LIMIT),
    ...NOTICES.flatMap((n) => (n.setting ? [on("settings/notices")(n.setting)] : [])),
  ];
}
export type Trial = { setting: Setting; href: string; entry: Entry };
export const trials = (c: Control): Trial[] => everySetting().flatMap(({ setting, href }) => { const entry = trialOf(c, setting); return entry ? [{ setting, href, entry }] : []; });
/** How many practice questions every family has now, as a number. */
export const practiceNow = (c: Control): number => Number.parseInt(forEveryone(c, PRACTICE), 10);

/** What can't be changed here, from the numbers the path itself runs on. */
const WORDS = ["none", "one", "two", "three", "four", "five", "six"];
const word = (n: number) => WORDS[n] ?? String(n);
export const FIXED_RULES: readonly { name: string; line: string }[] = [
  { name: "What Mastered Means", line: `${capital(word(STEP_SIZE.check))} of ${word(STEP_SIZE.check)} right, alone, with no help on the questions. Then ${word(STEP_SIZE.followup)} different ones right, ${FOLLOW_UP_DAYS} days later.` },
  { name: "No Question Twice", line: "A child never gets a question in a check that they have seen before." },
  { name: "Who Marks", line: "The answer is compared with an answer a person approved. No AI marks anything." },
  { name: "What a Child Sees", line: "Only questions that a person has approved." },
];
function capital(s: string): string {
  return s[0]!.toUpperCase() + s.slice(1);
}
