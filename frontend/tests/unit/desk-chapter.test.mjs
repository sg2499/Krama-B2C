// One chapter in Krama Control: what its page says about signing off and opening.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as C from "../../.test-build/lib/desk/chapter.mjs";
import { hasReason, REASON_LENGTH } from "../../.test-build/lib/reason.mjs";

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");
const server = (f) => readFileSync(new URL(`../../../backend/app/courses/${f}`, import.meta.url), "utf8");
const none = { new: 0, changed: 0, moved: 0, gone: 0 };
const skill = (id, more) => ({ id, number: id, title: `S${id}`, questions: 13, repeats: 0, takenBack: 0, moved: 0, worthALook: 0, enough: true, enoughSigned: true, given: 0, changes: 0, isRead: true, readBy: "Ravi", readAt: "2027-01-04T09:35:59Z", ...more });
const signed = { id: 7, at: "2027-01-04T09:35:59Z", who: "Ravi", roles: "Academic Reviewer", questions: 26, isThis: true };
const chapter = (more) => ({ id: 1, course: "ICSE Class 3 Mathematics", number: 1, title: "One", openedAt: null, openedBy: null, mark: "a", questions: 26, moved: 0, worthALook: 0, signedOff: signed, changes: none, short: [], skills: [skill(1), skill(2)], needed: 13, ...more });
const facts = (c, open = true) => C.factsOf(c, { open });
const whole = (f) => `${f.line} ${f.more ?? ""}`;

describe("a button is there only when the server would say yes, and otherwise the page says what is missing", () => {
  test("ready", () => {
    assert.ok(C.canOpen(chapter()) && !C.canSignOff(chapter()), "signed off as it is: nothing to sign");
    assert.ok(C.canSignOff(chapter({ signedOff: null })));
    assert.equal(facts(chapter()).open.more, undefined);
  });
  test("not read", () => {
    const c = chapter({ signedOff: null, skills: [skill(1), skill(2, { isRead: false })] });
    assert.ok(!C.canSignOff(c));
    assert.match(whole(facts(c).read), /1 of 2 skills\. One is still to be read/);
    assert.match(facts(c).signed.more, /once every skill is read/);
  });
  test("a skill with nothing in it is not something to read", () => {
    const c = chapter({ signedOff: null, skills: [skill(1), skill(2, { questions: 0, isRead: false, enough: false })] });
    assert.ok(C.canSignOff(c));
  });
  test("not signed off, or too few", () => {
    const c = chapter({ signedOff: null });
    assert.ok(!C.canOpen(c));
    assert.match(facts(c).open.more, /once it is signed off/);
    assert.ok(!C.canOpen(chapter({ short: [2] })));
    assert.match(facts(chapter({ short: [2] })).open.more, /enough signed-off questions\. One doesn’t yet/);
  });
  test("open already", () => assert.ok(!C.canOpen(chapter({ openedAt: signed.at, openedBy: "Nila" }))));
  test("what is asked twice is counted apart: it is approved, and given to nobody", () => {
    assert.match(facts(chapter({ skills: [skill(1, { repeats: 3 }), skill(2)] })).approved.line, /3 are asked twice, so no child is given them/);
    assert.doesNotMatch(facts(chapter()).approved.line, /twice/);
  });
  test("nothing loaded", () => {
    const c = chapter({ questions: 0, signedOff: null, skills: [skill(1, { questions: 0, isRead: false })] });
    assert.ok(!C.canSignOff(c));
    assert.match(facts(c).approved.line, /No question of this chapter is loaded/);
  });
  test("a reviewer is told who opens it", () => assert.equal(facts(chapter(), false).open.more, "An Owner opens it."));
});

describe("what children have is never mixed up with what is loaded", () => {
  const open = { openedAt: signed.at, openedBy: "Nila" };
  test("after a new file", () => {
    const c = chapter({ ...open, signedOff: { ...signed, isThis: false }, changes: { ...none, changed: 3, new: 1 } });
    assert.match(facts(c).signed.more, /^Different since then: 3 changed and 1 new\. Children go on with what was signed off/);
  });
  test("a take-back alone waits for nobody", () => {
    const c = chapter({ ...open, signedOff: { ...signed, isThis: false } });
    assert.match(facts(c).signed.more, /That worked at once/);
  });
  test("how many can be given is the server's own count", () => assert.match(facts(chapter({ ...open, skills: [skill(1, { given: 12 }), skill(2, { given: 13 })] })).open.line, /Children can be given 25 questions of it now/));
  test("a skill that ran short is said, and the chapter stays open", () => assert.match(facts(chapter({ ...open, short: [1] })).open.more, /One skill has run short/));
});

describe("before signing, only what is known is said", () => {
  test("never that everything was read", () => {
    const said = C.beforeSigning(chapter({ signedOff: null, moved: 61, worthALook: 1 })).join(" ");
    assert.match(said, /You sign off 26 questions, exactly as they are now/);
    assert.match(said, /61 of them are used in another step than the one they were written for\. You sign that off too/);
    assert.match(said, /1 is marked as worth a second look/);
    assert.match(said, /No child sees it before the chapter is opened/);
    assert.doesNotMatch(said, /read every|have read/);
  });
  test("in an open chapter it goes to children at once, and that is said", () => assert.match(C.beforeSigning(chapter({ openedAt: signed.at })).at(-1), /children get this set at once/));
});

describe("the Courses page's last column", () => {
  const row = (more) => C.rowOf({ isOpen: false, signedOffAt: null, changes: 0, short: 0, ...more });
  test("three states", () => assert.deepEqual([row().state, row({ signedOffAt: signed.at }).state, row({ isOpen: true, signedOffAt: signed.at }).state], ["Closed", "Signed Off", "Open"]));
  test("a corrected answer that children don't have yet is not kept quiet", () => {
    assert.equal(row({ isOpen: true, signedOffAt: signed.at, changes: 1, short: 2 }).line, "1 change not signed off, 2 skills short");
    assert.equal(row({ signedOffAt: signed.at, changes: 3, short: 2 }).line, "3 changes not signed off");
  });
});

describe("the page and the server agree", () => {
  test("the steps, in the same order", () => {
    const steps = [.../class Step\(StrEnum\):\n([^]*?)\n\n/.exec(server("steps.py"))[1].matchAll(/= "([^"]+)"/g)].map(([, s]) => s);
    assert.deepEqual(C.STEPS.map((s) => s.step), steps);
  });
  test("everything the server finds worth a look has words of its own", () => {
    const names = [.../def worth_a_look[^]*?found = \{([^]*?)\}/.exec(server("wording.py"))[1].matchAll(/"([^"]+)":/g)].map(([, n]) => n);
    assert.equal(names.length, 4);
    for (const n of [...names, "same as one taken back"]) assert.notEqual(C.worthTitle(n), "Worth a Second Look", n);
    assert.match(server("sign_off.py"), /"same as one taken back"/);
  });
  test("a reason is as long and as short here as there", () => {
    assert.match(server("chapter_routes.py"), new RegExp(`max_length=${REASON_LENGTH}`));
    assert.match(server("chapter_routes.py"), /isalnum\(\) for c in self\.why\) >= 8/);
    assert.ok(hasReason("12345678") && !hasReason("1234567") && hasReason("उत्तर गलत लिखा है"));
  });
  test("an address holds a whole number or there is no page", () => {
    assert.deepEqual(["1", "42", "0", "01", "1.5", "CH01", "-1", "", "9999999999"].map(C.idIn), [1, 42, null, null, null, null, null, null, null]);
  });
});

test("a picture is shown as a picture, never as part of the page", () => {
  for (const f of ["components/desk/Skill.tsx", "components/desk/Chapter.tsx"]) assert.doesNotMatch(read(f), /dangerouslySetInnerHTML|innerHTML/);
  assert.match(server("chapter_routes.py"), /data:image\/svg\+xml;base64/);
});
