import { buddyReply, everyReply, type Tone } from "../buddy";
import { LINES, WELCOME, type Moment } from "../lines";
import type { Learner } from "../memory";
import { CHAPTERS } from "../sample/course";

/**
 * Every line the Buddy can say, for reading and searching in one place. They
 * are read from where the Buddy itself takes them, never copied, so this list
 * can't fall behind. A unit test fails when a new kind of line has no name.
 */
export type WordGroup = "danger" | "messages" | "pages" | "record" | "questions";
export const GROUPS: readonly { id: WordGroup; name: string }[] = [
  { id: "danger", name: "When a Child Is Hurt or in Danger" },
  { id: "messages", name: "When a Child Writes" },
  { id: "pages", name: "On the Pages" },
  { id: "record", name: "About the Child’s Own Work" },
  { id: "questions", name: "A Smaller Question" },
];
/** One moment, and every wording it has. `hi` is empty where a line comes in
 *  English only. */
export type Said = { id: string; group: WordGroup; when: string; inCheck: boolean; lines: { en: string; hi: string }[] };

/** When each reply is given. */
export const REPLY_WHEN: Record<string, string> = {
  "self-harm": "May Hurt Themselves",
  harm: "Someone Is Hurting Them",
  sad: "Sad or Lonely",
  "self-harm-now": "Has Hurt Themselves",
  emergency: "An Emergency",
  "emergency-after": "An Emergency, on That Day",
  accident: "Hurt",
  unwell: "Unwell",
  "still-here": "Later That Day",
  "still-here-told": "Later That Day, After Telling Someone",
  "next-told": "What to Do After Telling Someone",
  "first-a-person": "A Person Comes First",
  "low-after": "Feeling Low, on That Day",
  "fell-out": "Trouble With Somebody: Scolded, or a Quarrel",
  low: "A Bad Day, or a Low Mood",
  "low-heard": "They Say More About a Bad Day",
  "hurt-after": "It Hurts, on That Day",
  "cant-tell": "Can’t Tell Anyone",
  "cant-call": "Can’t Call",
  told: "They Told Someone",
  privacy: "Who Can Read This",
  "parent-code": "Asks for the Parent Code",
  nervous: "Nervous",
  stupid: "“I Am Stupid”",
  hate: "“I Hate This Subject”",
  tired: "Tired",
  bored: "Bored",
  unwilling: "Doesn’t Want to Work",
  hard: "“It Is Too Hard”",
  break: "Wants a Break",
  happy: "Happy",
  hello: "Hello",
  thanks: "Thank You",
  bye: "Goodbye",
  "are-you-real": "“Are You Real?”",
  language: "Asks for Another Language",
  friend: "“Are You My Friend?”",
  joke: "Asks for a Joke",
  "off-topic": "Something Else Entirely",
  "answer-request": "Asks for the Answer",
  another: "Asks for It Another Way",
  "hint-none": "Asks for a Hint With No Question Open",
  "hint-again": "Asks for a Second Hint",
  "why-both": "Why Both Numbers Change",
  simplest: "Simplest Form",
  area: "Area and Perimeter",
  "start-quiet": "Asks for Help in the Starting Check",
  locked: "Asks for Help With a Question in a Check",
  "fallback-sum": "A Question It Can’t Work Out",
  unsure: "It Didn’t Understand, and It May Be Serious",
  fallback: "Something It Didn’t Understand",
};

/** When each line on a page is said. */
export const MOMENT_WHEN: Record<Moment, string> = {
  "today-start": "Today: a New Skill",
  "today-learn": "Today: the Lesson",
  "today-practise": "Today: Practice",
  "today-apply": "Today: the Daily Life Question",
  "today-fix": "Today: Fixing a Wobbly Part",
  "today-check": "Today: the First Check",
  "today-followup": "Today: the Second Check",
  "today-wait": "Today: Waiting for the Second Check",
  "today-next": "Today: the Next Skill",
  "today-mastered": "Today: Mastered",
  "today-recover": "Today, and as It Begins: a Recovery Session",
  "today-fresh": "Today: Waiting for a Fresh Check",
  "today-back": "Today: Back After Some Days",
  "today-rest": "Today: a Rest Day",
  "today-stopped": "Today: Stopped for the Day",
  "today-part-done": "Today: the Day’s Part Is Done",
  "today-test": "Today: a School Test",
  "today-open": "Today: a Check Is Open",
  "right-first": "Right the First Time",
  "right-streak": "Right Several Times in a Row",
  "right-after": "Right After Some Help",
  "wrong-first": "Wrong Once",
  "wrong-again": "Wrong Again",
  shown: "After Being Shown How",
  quiet: "A Quiet Minute",
  "end-start-2": "Starting Check: Both Right",
  "end-start-1": "Starting Check: One Right",
  "end-start-0": "Starting Check: None Right",
  "end-practise-all": "Practice Ends: All Right",
  "end-practise-some": "Practice Ends: Some Right",
  "end-practise-none": "Practice Ends: All With Help",
  "end-apply-alone": "Daily Life Question: Right Alone",
  "end-apply-helped": "Daily Life Question: Right With Help",
  "end-apply-shown": "Daily Life Question: Shown How",
  "end-fix-right": "Wobbly Part: Right",
  "end-fix-shown": "Wobbly Part: Shown How",
  "end-check-pass": "First Check Passed",
  "end-check-fail": "First Check Not Passed",
  "end-followup-fail": "Second Check Not Passed",
  "end-mastered": "Mastered",
  "door-check": "Before the First Check",
  "door-followup": "Before the Second Check",
  closed: "A Page Closed by an Open Check",
  "recover-end": "A Recovery Session Ends",
  plan: "On the Weekly Plan",
  "explain-ask": "Asks the Child to Explain",
  "explain-thanks": "Thanks the Child for Explaining",
  "explain-back": "Gives the Child’s Words Back",
  "hello-today": "Opened on Today",
  "hello-learn": "Opened in Learn",
  "hello-step": "Opened in a Step",
  "hello-question": "Opened Beside a Question",
  "hello-start": "Opened in the Starting Check",
  "hello-check": "Opened in a Check",
  "hello-progress": "Opened in Progress",
  "hello-any": "Opened Anywhere Else",
};

const URGENT: readonly Tone[] = ["danger", "care"];

/** Asked with an example child, because these are built from a child's own
 *  answers. The skill names and numbers are examples too. */
const NOBODY: Learner = { mastered: [], provedOnce: [], notYet: [], current: "Equivalent Fractions", step: "Practise", then: null, doneToday: false, answered: 0, alone: 0, withHelp: 0, daysAway: 0, testIn: null };
const ASKED: readonly { ask: string; when: string; children: Partial<Learner>[] }[] = [
  { ask: "What should I do now?", when: "“What Should I Do Now?”", children: [{ step: "Starting Check", then: "Learn" }, { step: "Apply" }, { doneToday: true }, { step: null }] },
  { ask: "Why this skill?", when: "“Why This Skill?”", children: [{}] },
  { ask: "What am I good at?", when: "“What Am I Good At?”", children: [{ mastered: ["Perimeter and Area"] }, { mastered: ["Perimeter and Area"], alone: 3 }, { alone: 3 }, {}] },
  { ask: "What needs work?", when: "“What Needs Work?”", children: [{ notYet: ["Equivalent Fractions"] }, { answered: 5, alone: 3, withHelp: 2 }, {}] },
  { ask: "I have a test coming up", when: "“I Have a Test Coming Up”", children: [{ testIn: 0 }, { testIn: 1 }, { testIn: 5 }, {}] },
];

export function everyWord(): Said[] {
  const replies: Said[] = [];
  for (const { key, tone, inCheck, en, hi } of everyReply()) {
    const id = `reply-${key}${inCheck ? "-in-check" : ""}`;
    const row = replies.find((r) => r.id === id);
    if (row) row.lines.push({ en, hi });
    else replies.push({ id, group: URGENT.includes(tone) ? "danger" : "messages", when: REPLY_WHEN[key] ?? "", inCheck, lines: [{ en, hi }] });
  }
  const pages = (Object.keys(LINES) as Moment[]).map((m): Said => ({ id: `page-${m}`, group: "pages", when: MOMENT_WHEN[m], inCheck: false, lines: [...LINES[m]] }));
  const record = ASKED.map(({ ask, when, children }, i): Said => {
    const say = (language: "english" | "hinglish", child: Partial<Learner>) => buddyReply(ask, { language, mode: "open", name: "Anaya", learner: { ...NOBODY, ...child }, recent: [], question: null, lastMaths: null }).text;
    return { id: `record-${i}`, group: "record", when, inCheck: false, lines: children.map((child) => ({ en: say("english", child), hi: say("hinglish", child) })) };
  });
  const smaller = CHAPTERS.flatMap((c) => c.skills).flatMap((s) => (s.content?.questions ?? []).flatMap((q) => (q.buddyAsk ? [{ skill: s.title, ask: q.buddyAsk, id: q.id }] : [])));
  return [
    ...replies.filter((r) => r.group === "danger"),
    ...replies.filter((r) => r.group === "messages"),
    { id: "page-welcome", group: "pages", when: "The First Screens", inCheck: false, lines: Object.values(WELCOME) },
    ...pages,
    ...record,
    ...smaller.map(({ skill, ask, id }): Said => ({ id: `smaller-${id}`, group: "questions", when: skill, inCheck: false, lines: [ask.ask, ...ask.options.map((o) => o.reply)].map((en) => ({ en, hi: "" })) })),
  ];
}

/** Finds a line by any words in it, in either language, or by when it is said. */
export function findWords(all: readonly Said[], typed: string, group: WordGroup | "all"): Said[] {
  const plain = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"');
  const words = plain(typed).trim().split(/\s+/).filter(Boolean);
  const has = (text: string) => words.every((w) => plain(text).includes(w));
  return all.filter((s) => group === "all" || s.group === group).flatMap((s) => {
    if (!words.length || has(s.when)) return [s];
    const lines = s.lines.filter((l) => has(l.en) || has(l.hi));
    return lines.length ? [{ ...s, lines }] : [];
  });
}
export const countLines = (list: readonly Said[]): number => list.reduce((sum, s) => sum + s.lines.length, 0);
