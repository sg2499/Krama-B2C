import type { Moment } from "./lines";

/**
 * What the page says when a parent has said no to the Buddy. Plain sentences
 * in the page's own voice: nobody says "I", nobody says the Buddy's name, and
 * none sends a child home to tell someone, because home may be where it hurts.
 *
 * There is one only where the page would otherwise lose something, such as the
 * date of the second check. Every other moment is in NOTHING_TO_SAY, so a new
 * moment can't be forgotten: the unit tests fail until it is in one or the
 * other. All of these are drafts for the academic reviewer.
 */
export const PLAIN: Partial<Record<Moment, string>> = {
  "today-part-done": "Today’s part is done. Your place is saved.",
  quiet: "Take your time. Press “I’m Stuck” if you want a hint.",

  "end-start-2": "Both right already. The lesson comes next.",
  "end-start-1": "One of the two was right. The lesson fills in the rest.",
  "end-start-0": "This is new, so the lesson is the right place to begin.",
  "end-practise-all": "All three right the first time, without help.",
  "end-practise-some": "{n} of the 3 right the first time, without help. The next steps look at what was tricky.",
  "end-practise-none": "All three done, with help along the way. That is what help is for.",
  "end-apply-alone": "Right the first time, without help.",
  "end-apply-helped": "It took a second look, and you worked it out.",
  "end-apply-shown": "That one was hard. The same idea comes once more before your check.",
  "end-fix-right": "This skill leans on an earlier idea: {earlier}. Your check will show if it holds.",
  "end-fix-shown": "This skill leans on an earlier idea: {earlier}. Read the lesson once more before your check.",
  "end-check-pass": "Both right, with no help on the questions. The second check opens on {date}.",
  "end-check-fail": "{n} of 2 this time. That shows what to work on. A Recovery Session comes next, and then a fresh check.",
  "end-followup-fail": "{n} of 2 after a week. Some of it faded, which happens to everyone. A Recovery Session brings it back.",
  "end-mastered": "You did it alone twice, a week apart.",

  "door-check": "Two questions you haven’t seen, for you to do on your own.",
  "door-followup": "You have done {title} on your own once. Here are two different questions.",
  closed: "You have a check open in {title}. Finish it on your own first, and this page opens again.",
  "recover-end": "You went back over the idea. A fresh check comes next, with two questions you have never seen. It opens on another day.",
  plan: "The plan follows your answers, so it changes when you do. If you miss a day, carry on the next one.",
};

/** The page already says these in its own heading and words. */
export const NOTHING_TO_SAY: readonly Moment[] = [
  "today-start", "today-learn", "today-practise", "today-apply", "today-fix", "today-check", "today-followup",
  "today-wait", "today-next", "today-mastered", "today-recover", "today-fresh", "today-back", "today-rest", "today-stopped", "today-test", "today-open",
  "right-first", "right-streak", "right-after", "wrong-first", "wrong-again", "shown",
  "explain-ask", "explain-thanks", "explain-back",
  "hello-today", "hello-learn", "hello-step", "hello-question", "hello-start", "hello-check", "hello-progress", "hello-any",
];

/** The first screens, without the Buddy. */
export const PLAIN_WELCOME = {
  hello: "Welcome, {name}",
  day: "Krama Home gives you one small job each day. When it is done, you are done.",
  stuck: "Stuck is fine. Press “I’m Stuck” on a question and a hint opens.",
  parents: "Your parents can see your work in this account.",
  someone: "This button is on every screen. It is for when something is wrong, or you want to talk to a person.",
  chapter: "Which chapter is your class on?",
  time: "Which days, and for how long?",
  test: "Is a school test coming up?",
} as const;

/** Talk to Someone, for every child. The helplines' own facts are the ones the
 *  Buddy gives. */
export const TALK_TO_SOMEONE = {
  title: "Talk to Someone",
  ask: "Is something wrong, or do you feel unsafe? It is right to tell a person.",
  tell: "Go to a grown-up you feel safe with, like a teacher. If the first person doesn’t help, tell another.",
  noPhone: "No phone? Ask a teacher or a neighbour you trust to call with you.",
  quiet: "Krama is not told that you opened this.",
} as const;
/** Who to call, each with what it is for. 1098 comes first because it is the one
 *  for children. */
export const CALLS = [
  { number: "1098", why: "It is free, day and night, and it is for children." },
  { number: "112", why: "If you are in danger right now." },
] as const;
