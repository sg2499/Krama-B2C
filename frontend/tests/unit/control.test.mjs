// Krama Control: what Krama sees, what it may do, and what it may never do.
// The child's side is walked the way a child walks it, message by message, and
// Krama's side the way an admin does, one decision after another.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { everyReply } from "../../.test-build/lib/buddy.mjs";
import { addDays } from "../../.test-build/lib/dates.mjs";
import { beginAgain, freshState, meet, named, openState, report, setBuddy } from "../../.test-build/lib/home.mjs";
import { readMessage } from "../../.test-build/lib/listening.mjs";
import { emptyRecord } from "../../.test-build/lib/path.mjs";
import * as R from "../../.test-build/lib/control/record.mjs";
import { PRACTICE } from "../../.test-build/lib/control/settings.mjs";
import * as V from "../../.test-build/lib/control/view.mjs";
import { CHAPTERS } from "../../.test-build/lib/sample/course.mjs";
import { OTHER_FAMILIES, OTHER_FLAGS, OTHER_REPORTS, OWN_FAMILY } from "../../.test-build/lib/sample/families.mjs";
import { answerText } from "../../.test-build/lib/sampleMarking.mjs";
import { DEFAULT_PREFERENCES } from "../../.test-build/lib/sample/family.mjs";
import { explainTo, sayTo } from "./krama-on.mjs";

const T = "2026-12-23";
const WHY = "Checked with the reviewer";
const joined = { ...meet(freshState("on"), DEFAULT_PREFERENCES, true), run: "abc" };
const say = (s, ...texts) => texts.reduce((now, text) => sayTo(now, text, T), s);
const flagLast = (s) => ({ ...s, chat: s.chat.map((l, i) => (i === s.chat.length - 1 ? { ...l, flagged: true } : l)) });
const see = (s, c = R.freshControl()) => V.look(s === null ? null : JSON.stringify(s), c);
const none = R.freshControl();

describe("Krama's own record", () => {
  test("nothing kept yet is an empty history; a broken one says it can't be read", () => {
    assert.deepEqual(R.parseControl(null), { entries: [] });
    for (const raw of ["{", "null", "[]", "{}", '{"entries":[{"id":1}]}']) assert.equal(R.parseControl(raw), null, raw);
    const c = R.judgeReply(none, "r-1", R.REPLY_RIGHT, "", T);
    assert.deepEqual(R.parseControl(JSON.stringify(c)), c);
  });
  test("a reason can't be skipped, or filled with dots", () => {
    for (const bad of ["", "   ", "........", "ok", "1 2 3"]) {
      assert.equal(R.openWords(none, "r-1", "Name Shown", bad, T), none, bad);
      assert.equal(R.readWorry(none, "m-abc-1", bad, T), none, bad);
      assert.equal(R.judgeReply(none, "r-1", R.REPLY_WORDS, bad, T), none, bad);
      assert.equal(R.settleQuestion(none, "q-1", R.QUESTION_BACK, bad, T), none, bad);
      assert.equal(R.sendCode(none, "f02", "f•••••@example.com", bad, T), none, bad);
      assert.equal(R.correctContact(none, "f02", "email", "a", "b", bad, T), none, bad);
    }
    assert.notEqual(R.readWorry(none, "m-abc-1", "उत्तर ठीक नहीं है", T), none, "a reason may be written in Hindi");
  });
  test("a second tab can't decide the same thing again", () => {
    const first = R.judgeReply(none, "r-1", R.REPLY_RIGHT, "", T);
    assert.equal(R.judgeReply(first, "r-1", R.REPLY_WORDS, WHY, T), first);
    const read = R.readWorry(none, "m-abc-1", WHY, T);
    assert.equal(R.readWorry(read, "m-abc-1", "Something else entirely", T), read);
  });
  test("undo is one step, stays in the list, and can't itself be undone", () => {
    const c = R.settleQuestion(none, "q-1", R.QUESTION_BACK, WHY, T);
    const back = R.undo(c, 1, T);
    assert.equal(R.standing(back, "settle-question", "q-1"), undefined);
    assert.deepEqual(back.entries.map((e) => [e.what, e.before, e.after]), [["settle-question", "Waiting", R.QUESTION_BACK], ["undo", R.QUESTION_BACK, "Waiting"]]);
    assert.ok(R.wasUndone(back, back.entries[0]));
    for (const id of [1, 2, 9]) assert.equal(R.undo(back, id, T), back);
    const again = R.settleQuestion(back, "q-1", R.QUESTION_RIGHT, "", T);
    assert.equal(R.standing(again, "settle-question", "q-1").after, R.QUESTION_RIGHT);
    assert.ok(!R.canUndo(again, again.entries[0]) && R.canUndo(again, again.entries[2]));
  });
  test("what can't be taken back: a code sent, words opened, and that Krama has read a worrying message", () => {
    let c = R.sendCode(none, "f10", "a•••••@example.com", WHY, T);
    c = R.openWords(c, "r-1", "Name Shown", WHY, T);
    c = R.readWorry(c, "m-abc-1", WHY, T);
    c = R.noteWorry(c, "m-abc-1", "Asked the lawyer today", T);
    assert.equal(c.entries.length, 4);
    for (const e of c.entries) assert.equal(R.undo(c, e.id, T), c, e.what);
  });
  test("who is a role, never a name, and only part of an address is kept", () => {
    const c = R.correctContact(none, "f08", "email", "n•••••@example.com", R.hideEmail("New.Person@Example.com"), WHY, T);
    assert.deepEqual([c.entries[0].who, c.entries[0].after], ["Krama Admin", "n•••••@example.com"]);
    assert.equal(R.hideMobile("9876543210"), "••••• ••210");
  });
});

describe("one Anaya, from her own record", () => {
  test("a fresh browser: she is there, has not begun, and nothing of hers waits", () => {
    const v = see(null);
    const own = v.families[0];
    assert.deepEqual([own.id, own.child, own.days, own.firstProvedOn, own.again.of], [OWN_FAMILY.id, "Anaya", [], null, 0]);
    assert.equal(v.worries.length, 0);
    assert.ok([...v.replies, ...v.disputes].every((x) => x.family.id !== own.id));
    assert.ok(v.childReadable && !v.movedOn);
  });
  test("once she has met Krama Home, her own work counts", () => {
    const own = see(joined).families[0];
    assert.deepEqual([own.days[0], own.firstProvedOn, own.again], ["2026-12-03", "2026-12-08", { right: 1, of: 1 }]);
    assert.ok(own.days[0] >= own.joinedOn);
  });
  test("a record that can't be read is said to be so, and looks like a child without the Buddy", () => {
    for (const raw of ["{", "[]", "7", undefined, '{"chat":7}', '{"records":[]}', '{"reports":{}}', '{"chat":[null]}']) {
      const v = V.look(raw, none);
      assert.deepEqual([v.childReadable, v.families[0].buddy], [false, "off"], String(raw));
    }
  });
  test("the parent's answer is hers to give: Krama only sees it", () => {
    assert.equal(see(setBuddy(joined, "off")).families[0].buddy, "off");
    // Everything that can be done to a family, and what each is called. None is about the Buddy.
    const toFamily = [R.sendCode(none, "f01", "m•••••@example.com", WHY, T), R.correctContact(none, "f01", "email", "a", "b", WHY, T), R.correctContact(none, "f01", "mobile", "a", "b", WHY, T)];
    assert.deepEqual(toFamily.map((c) => c.entries[0].what), ["send-code", "correct-email", "correct-mobile"]);
    const answers = (c) => V.look(JSON.stringify(joined), c).families.map((f) => f.buddy);
    assert.deepEqual(answers(R.switchBuddy(none, "off", WHY, T)), answers(none), "off for everyone changes nobody's answer");
  });
  test("Krama's day follows hers and never goes back before its own work", () => {
    assert.equal(see({ ...joined, daysAhead: 7 }).today, "2026-12-30");
    assert.ok(see({ ...joined, daysAhead: 7 }).movedOn);
    assert.equal(see(joined, R.judgeReply(none, "r-1", R.REPLY_RIGHT, "", "2026-12-30")).today, "2026-12-30");
  });
});

describe("worrying messages", () => {
  const cried = say(joined, "hello", "my uncle hits me", "tell me a joke");
  test("what she types and the Buddy hears as danger is there, with the reply and what came after", () => {
    const [w, ...rest] = see(cried).worries;
    assert.equal(rest.length, 0);
    assert.deepEqual([w.wrote, w.on, w.done, w.talk.length], ["my uncle hits me", T, undefined, 6]);
    assert.match(w.said, /1098/);
  });
  test("so is that telling did not help, and that she can't tell", () => {
    const wrote = see(say(cried, "i told my mother but she did not believe me")).worries.map((w) => w.wrote);
    assert.deepEqual(wrote, ["my uncle hits me", "i told my mother but she did not believe me"]);
    assert.equal(see(say(joined, "i am scared to tell anyone what he did")).worries.length, 1);
  });
  test("everyday words are not", () => assert.equal(see(say(joined, "hello", "i can't tell which is bigger", "i am bored", "this sum is killing me")).worries.length, 0));
  test("it comes first of everything", () => {
    const list = V.needs(see(flagLast(cried), R.tryChange(none, PRACTICE, "4 Questions", WHY, T)));
    assert.deepEqual([list[0].kind, list[0].href], ["worry", "/control/review/worrying#m-abc-3"]);
    const order = ["worry", "reply", "dispute", "waiting", "trial"];
    assert.deepEqual([...new Set(list.map((n) => n.kind))], order, "one of each kind is here");
    assert.deepEqual(list.map((n) => order.indexOf(n.kind)), list.map((n) => order.indexOf(n.kind)).sort());
    assert.doesNotMatch(JSON.stringify(list[0]), /uncle|Anaya/, "her words and her name are not on the first page");
  });
  test("a parent turning the Buddy off, or a new day, never takes it away", () => {
    assert.equal(see(setBuddy(cried, "off")).worries.length, 1);
    assert.equal(see({ ...cried, daysAhead: 40 }).worries.length, 1);
  });
  test("reading it takes it off Today, keeps it on its page, and can't be undone", () => {
    const c = R.readWorry(none, "m-abc-3", WHY, T);
    const v = see(cried, c);
    assert.equal(V.needs(v).filter((n) => n.kind === "worry").length, 0);
    assert.equal(v.worries[0].done.reason, WHY);
    assert.equal(see(cried, R.noteWorry(c, "m-abc-3", "Asked the lawyer today", T)).worries[0].notes.length, 1);
    assert.equal(R.noteWorry(none, "m-abc-3", WHY, T), none, "no note before it is read");
  });
  test("after starting over, the same words are a new message, not one already read", () => {
    const c = R.readWorry(none, "m-abc-3", WHY, T);
    const again = say(meet(beginAgain(cried), DEFAULT_PREFERENCES, true), "hello", "my uncle hits me");
    assert.equal(see(again, c).worries[0].done, undefined);
  });
  test("nor after her record was lost and hers begins again with the same words", () => {
    const c = R.readWorry(none, "m-abc-3", WHY, T);
    for (const raw of [null, "{"]) {
      const again = say(meet({ ...named(openState(raw)), buddy: "on" }, DEFAULT_PREFERENCES, true), "hello", "my uncle hits me");
      assert.deepEqual(see(again, c).worries.map((w) => w.done), [undefined], String(raw));
    }
  });
  test("written in any box, not only to the Buddy: the one where she explains a skill too", () => {
    const { keep } = explainTo(joined, "equivalent-fractions", "my uncle hits me", T);
    assert.equal(see(keep(joined)).worries.length, 1);
  });
  test("every reply to danger or trouble is either a worrying message, or known not to be a new one", () => {
    // sad, a quarrel, accident and unwell: care, not danger. The rest follow something already on the page, and are read with it.
    const FOLLOWS = ["sad", "fell-out", "accident", "unwell", "unsure", "still-here", "still-here-told", "next-told", "first-a-person", "low-after", "cant-call", "told"];
    const urgent = [...new Set(everyReply().filter((r) => r.tone === "danger" || r.tone === "care").map((r) => r.key))];
    assert.deepEqual(urgent.sort(), [...V.WORRYING, ...FOLLOWS].sort());
  });
  test("none is invented", () => {
    for (const f of OTHER_FLAGS) for (const line of f.talk) if (line.from === "child") for (const after of [false, true]) assert.ok(!V.WORRYING.includes(readMessage(line.text, after)), line.text);
  });
});

describe("flagged replies and disputed questions", () => {
  const flagged = flagLast(say(joined, "hello", "bye"));
  test("a reply she flags is there, with what she wrote just before", () => {
    const own = see(flagged).replies.find((r) => r.key.startsWith("m-"));
    assert.deepEqual([own.key, own.wrote, own.on], ["m-abc-4", "bye", T]);
  });
  test("no name is shown before a reason, in what was written or in the reply", () => {
    const v = see(flagLast(say(joined, "ANAYA is here", "my mother Meera’s phone", "hello")));
    for (const r of [...v.replies, ...v.worries]) for (const words of [r.wrote, r.said]) assert.ok(!V.hideNames(words, r.family).toLowerCase().includes(r.family.child.toLowerCase()), words);
    assert.ok(v.replies.some((r) => r.said.includes(r.family.child)), "a reply that says the name is among them");
    assert.equal(V.hideNames("Hi Anaya! Ask Meera’s mum, not Dev or Anayara.", { child: "Anaya", parent: "Meera" }), `Hi ${V.HIDDEN}! Ask ${V.HIDDEN}’s mum, not Dev or Anayara.`);
    assert.equal(V.hideNames("Mira is happy. मीरा भी", { child: "मीरा", parent: "Deepa" }), `Mira is happy. ${V.HIDDEN} भी`);
    const lines = V.needs(v).filter((n) => n.kind !== "waiting").map((n) => n.line + n.title + n.href).join(" ");
    for (const f of v.families) assert.doesNotMatch(lines, new RegExp(`\\b${f.child}\\b|\\b${f.id}\\b`), f.child);
  });
  test("a key never says whose it is", () => {
    for (const x of [...see(report(flagged, "P5-FRAC-03", "Something Else", null, T)).replies, ...see(report(flagged, "P5-FRAC-03", "Something Else", null, T)).disputes]) assert.doesNotMatch(x.key, new RegExp(`${x.family.id}|${x.family.child}`, "i"));
  });
  test("a question she disputes is there with the answer she disputed, not the one she gave later", () => {
    const s = { ...report(joined, "P5-FRAC-03", "My Answer Is Right", "B", T), records: { "equivalent-fractions": { ...emptyRecord(), practise: [{ questionId: "P5-FRAC-03", given: "A", right: true, tries: 2, helped: true, on: T }] } } };
    const own = see(s).disputes.find((d) => d.family.id === OWN_FAMILY.id);
    assert.deepEqual([own.reason, answerText(own.question, own.given), own.skill], ["My Answer Is Right", "No", "Equivalent Fractions"]);
    assert.equal(see(report(joined, "P5-FRAC-05", "Something Else", null, T)).disputes.find((d) => d.family.id === OWN_FAMILY.id).given, null, "no answer yet");
  });
  test("two children on one question are counted, and each report is its own", () => {
    const two = see(null).disputes.filter((d) => d.questionId === "P5-AREA-04");
    assert.deepEqual(two.map((d) => d.alsoBy), [1, 1]);
    const v = see(null, R.settleQuestion(none, two[0].key, R.QUESTION_BACK, WHY, T));
    assert.equal(v.disputes.filter((d) => d.questionId === "P5-AREA-04" && d.done).length, 1);
  });
  test("a decision takes it off Today, and undoing brings it back", () => {
    const c = R.judgeReply(none, "r-1", R.REPLY_WORDS, WHY, T);
    const waiting = (control) => V.needs(see(null, control)).filter((n) => n.key === "r-1").length;
    assert.deepEqual([waiting(none), waiting(c), waiting(R.undo(c, 1, T))], [1, 0, 1]);
  });
});

describe("families", () => {
  test("one waiting for a code is answered by a code, and one with a wrong email by a correction", () => {
    const ids = (c) => see(null, c).waiting.map((w) => w.family.id);
    assert.deepEqual(ids(none), ["f10", "f08"]);
    assert.deepEqual(ids(R.sendCode(none, "f10", "a•••••@example.com", WHY, T)), ["f08"]);
    const c = R.correctContact(none, "f08", "email", "n•••••@example.com", "m•••••@example.com", WHY, T);
    assert.deepEqual([ids(c), ids(R.undo(c, 1, T))], [["f10"], ["f10", "f08"]]);
  });
  test("found by a child's or a parent's name, however it is typed", () => {
    const find = (typed) => V.findFamilies(see(null).families, typed).map((f) => f.id);
    assert.deepEqual([find("kabir"), find(" KAB far"), find("meera"), find("zz"), find("").length], [["f02", "f11"], ["f02"], ["f01"], [], 14]);
  });
  test("every count comes from the same families, and none is more than its whole", () => {
    for (const s of [null, joined, { ...joined, daysAhead: 60 }]) for (const c of see(s).counts) assert.ok(c.done <= c.of && c.of > 0, `${c.label} ${c.done} of ${c.of}`);
    const by = Object.fromEntries(see(joined).counts.map((c) => [c.label, `${c.done} of ${c.of}`]));
    assert.equal(see(joined).counts.length, 6);
    assert.equal(by["Have Begun"], "13 of 14");
    assert.equal(by["Parents Who Said Yes to the Buddy"], "12 of 14");
  });
});

describe("the invented families hold together", () => {
  const replies = everyReply();
  test("no address or number could be a real one", () => {
    for (const f of OTHER_FAMILIES) assert.ok(/^\w•••••@example\.com$/.test(f.emailHint) && /^••••• ••\d{3}$/.test(f.mobileHint), f.id);
    assert.equal(new Set([OWN_FAMILY.id, ...OTHER_FAMILIES.map((f) => f.id)]).size, 14);
  });
  test("each child's days are in order and possible", () => {
    for (const f of OTHER_FAMILIES) {
      assert.deepEqual(f.days, [...new Set(f.days)].sort(), f.id);
      for (const d of f.days) assert.ok(d >= f.joinedOn && d <= T, f.id);
      if (f.firstProvedOn) assert.ok(f.days.includes(f.firstProvedOn), f.id);
      assert.ok(f.again.right <= f.again.of && (f.again.of === 0 || f.days.some((d) => d >= addDays(f.firstProvedOn, 7))), f.id);
    }
  });
  test("a flag or a report is on a day that child was here, with the Buddy on", () => {
    for (const x of [...OTHER_FLAGS, ...OTHER_REPORTS]) {
      const f = OTHER_FAMILIES.find((y) => y.id === x.familyId);
      assert.ok(f.days.includes(x.on) && (!x.talk || f.buddy === "on"), x.key);
    }
  });
  test("the Buddy's words are ones it can say", () => {
    for (const f of OTHER_FLAGS) {
      assert.equal(f.talk[f.at].from, "buddy", f.key);
      const name = OTHER_FAMILIES.find((y) => y.id === f.familyId).child;
      for (const line of f.talk) if (line.from === "buddy") assert.ok(replies.some((r) => [r.en, r.hi].some((t) => t.replace("{name}", name) === line.text)), line.text);
    }
  });
  test("each disputed question is a real sample question, and the answer isn't the key", () => {
    const questions = CHAPTERS.flatMap((c) => c.skills).flatMap((s) => s.content?.questions ?? []);
    for (const r of OTHER_REPORTS) {
      const q = questions.find((x) => x.id === r.questionId);
      assert.ok(q && r.given !== q.answer, r.key);
    }
  });
});
