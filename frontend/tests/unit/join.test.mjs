// Ship 3 of H1 (b), 24 Dec 2026: joining, signing in and a forgotten password.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import * as j from "../../.test-build/lib/join.mjs";
import { SAMPLE_CHILD, SAMPLE_NEW_PASSWORD, SAMPLE_PARENT, SAMPLE_SIGN_IN } from "../../.test-build/lib/sample/joining.mjs";
import { CHILD } from "../../.test-build/lib/sample/family.mjs";
import { WE_KEEP } from "../../.test-build/lib/weKeep.mjs";

const good = (check, list, ...more) => list.forEach((v) => assert.equal(check(v, ...more), null, v));
const bad = (check, list, ...more) => list.forEach((v) => assert.ok(check(v, ...more), `accepted: ${v}`));
const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");

describe("what a parent types", () => {
  test("names, in any script people here use", () => {
    good(j.nameProblem, ["Meera", "Meera Rao", "A. R. Khan", "D’Souza", "D'Souza", "Anne-Marie", "मीरा", "மீரா", "  Meera  "]);
    bad(j.nameProblem, ["", "   ", "12345", "Meera1", "meera@example.com", "<b>", "a".repeat(61)]);
  });
  test("email", () => {
    good(j.emailProblem, ["meera@example.com", " Meera.R+home@Example.co.in "]);
    bad(j.emailProblem, ["", "meera", "meera@", "@example.com", "meera@example", "me era@example.com", "meera@@example.com", "meera@example..com", "meera@example.com."]);
    assert.equal(j.cleanEmail(" Meera@Example.com "), "meera@example.com");
  });
  test("an Indian mobile, however it is written", () => {
    good(j.mobileProblem, ["9876543210", "98765 43210", "+91 98765 43210", "+91-98765-43210", "09876543210", "919876543210", "0091 98765 43210"]);
    bad(j.mobileProblem, ["", "12345", "1234567890", "98765 4321", "98765432100", "+1 415 555 0100", "98765abcde"]);
    for (const same of ["9876543210", "+91 98765 43210", "0 98765-43210"]) assert.equal(j.cleanMobile(same), "9876543210");
  });
  test("the child’s sign-in name", () => {
    good(j.signInNameProblem, ["anaya.k", "Anaya.Kite", " rohan7 "], []);
    bad(j.signInNameProblem, ["", "abc", "7rohan", "an aya", "anaya@home", ".anaya", "anaya.", "an..aya", "a".repeat(21), "अनाया"], []);
    assert.match(j.signInNameProblem("Anaya", ["anaya"]), /taken/);
  });
  test("the password: ten characters, nothing easy to guess, and no forced symbols", () => {
    const about = { childName: "Anaya", signInName: "anaya.r", mobile: "98765 43210" };
    good(j.passwordProblem, ["paper kite river", "blue cycle", "Chaand par gaay", "नीली साइकिल पर"], about);
    bad(j.passwordProblem, ["", "short", "ninechars", "anaya loves kites", "my ANAYA.R pass", "9876543210", "98765 43210", "1234567890", "aaaaaaaaaa", "password123", "qwertyuiop", "          ", "a".repeat(65), "abababababab", "krama home", "meera 9876543210", "call 98765 43210"], about);
  });
  test("the server and the page hold one list of passwords to the same rules", () => {
    const { about, good: fine, ...wrong } = JSON.parse(readFileSync(new URL("../../../backend/tests/child_passwords.json", import.meta.url), "utf8"));
    const child = { childName: "Anaya", signInName: "anaya.r" };
    good(j.passwordProblem, fine, child);
    const words = { CHILD_PASSWORD_SHORT: /10 characters or more/, CHILD_PASSWORD_LONG: /too long/, CHILD_PASSWORD_NUMBERS: /Numbers alone/, CHILD_PASSWORD_EASY: /easy to guess\. Try/, CHILD_PASSWORD_NAME: /your child’s name/ };
    assert.ok(about && fine.length > 5);
    assert.deepEqual(Object.keys(wrong).sort(), Object.keys(words).sort());
    for (const [kind, those] of Object.entries(wrong)) for (const typed of those) assert.match(j.passwordProblem(typed, child) ?? "accepted", words[kind], `${kind}: ${typed}`);
  });
  test("every message is a sentence for a parent, never a rule in code", () => {
    const said = [j.nameProblem(""), j.nameProblem("1"), j.emailProblem(""), j.emailProblem("x"), j.mobileProblem(""), j.mobileProblem("1"), j.signInNameProblem("", []), j.signInNameProblem("a", []), j.signInNameProblem("7abcd", []), j.passwordProblem("", {}), j.passwordProblem("a", {}), j.passwordProblem("1234567890", {})];
    for (const line of said) assert.match(line, /^[A-Z].*[.?]$/, line);
    for (const line of said) assert.doesNotMatch(line, /invalid|required|error|field|regex/i, line);
    assert.equal(new Set(said).size, said.length, "and each says something of its own");
  });
  test("only CBSE Class 5 is open, and nothing else can go on", () => {
    assert.equal(j.isOpen("CBSE", 5), true);
    for (const [board, year] of [["ICSE", 5], ["CBSE", 6], ["ICSE", 10], [null, 5], ["CBSE", null]]) assert.equal(j.isOpen(board, year), false);
  });
});

describe("the five steps, in order", () => {
  const start = () => j.freshJoining();
  const you = (s) => j.sendCode(s);
  const confirm = (s) => j.confirmEmail(s);
  const agree = (s) => j.agree(j.setConsent(s, { account: true, buddy: "yes" }));
  const child = (s) => j.saveChild(s);
  const signIn = (s) => j.saveSignIn(s, "anaya.r");
  test("each opens the next, and no step can be jumped", () => {
    let s = start();
    const seen = [j.firstUnfinished(s)];
    for (const go of [you, confirm, agree, child, signIn]) {
      s = go(s);
      seen.push(j.firstUnfinished(s));
    }
    assert.deepEqual(seen, ["you", "confirm", "your-say", "your-child", "sign-in", "ready"]);
    assert.deepEqual(seen, j.JOIN_STEPS.map((x) => x.id));
    for (const later of ["confirm", "your-say", "your-child", "sign-in", "ready"]) assert.equal(j.mayOpen(start(), later), false, later);
    for (const step of j.JOIN_STEPS) assert.equal(j.mayOpen(s, step.id), true, `${step.id} can be gone back to`);
  });
  test("nothing is agreed for the parent", () => assert.deepEqual(start().consent, { account: false, buddy: null }));
  test("no account without the parent’s own yes, and no answer about the Buddy taken from silence", () => {
    const at = confirm(you(start()));
    for (const consent of [{}, { account: true }, { buddy: "yes" }, { buddy: "no" }]) assert.equal(j.firstUnfinished(j.agree(j.setConsent(at, consent))), "your-say", JSON.stringify(consent));
    for (const buddy of ["yes", "no"]) assert.equal(j.firstUnfinished(j.agree(j.setConsent(at, { account: true, buddy }))), "your-child", `Buddy ${buddy}`);
  });
  test("taking a yes back closes the way on again", () => {
    const s = signIn(child(agree(confirm(you(start())))));
    assert.equal(j.firstUnfinished(j.setConsent(s, { account: false })), "your-say");
  });
  test("a new email has to be confirmed again; the same one written differently does not", () => {
    const s = agree(confirm(you(start())));
    const other = j.setParent(s, { email: "someone@example.com" });
    assert.equal(j.firstUnfinished(other), "you");
    assert.equal(j.firstUnfinished(you(other)), "confirm");
    assert.equal(j.firstUnfinished(you(j.setParent(s, { email: SAMPLE_PARENT.email.toUpperCase() }))), "your-child");
  });
  test("a parent’s details that stop being right close the way on", () => assert.equal(j.firstUnfinished(j.setParent(signIn(child(agree(confirm(you(start()))))), { mobile: "12" })), "you"));
  test("a class that isn’t open can’t be saved", () => {
    const s = agree(confirm(you(start())));
    assert.equal(j.firstUnfinished(j.saveChild(j.setChild(s, { board: "ICSE" }))), "your-child");
    assert.equal(j.firstUnfinished(j.setChild(child(s), { classNumber: 7 })), "your-child", "nor changed to one after saving");
  });
  test("changing the child after the sign-in was chosen asks for the sign-in again", () => {
    const s = signIn(child(agree(confirm(you(start())))));
    assert.equal(j.firstUnfinished(child(j.setChild(s, { firstName: "Rohan" }))), "sign-in");
  });
  test("another child: the same contact, but its own code, consent, name and sign-in", () => {
    const s = j.anotherChild(signIn(child(agree(confirm(you(start()))))));
    assert.deepEqual(s.parent, start().parent);
    assert.deepEqual(s.consent, { account: false, buddy: null });
    assert.equal(s.child.firstName, "");
    assert.equal(j.firstUnfinished(s), "you");
    assert.equal(s.another, true);
  });
});

describe("the code sent to a parent", () => {
  test("five wrong tries close it until a new one is sent", () => {
    let c = j.freshCode();
    for (let i = 0; i < 4; i += 1) c = j.tryCode(c, "111111");
    assert.deepEqual([c.state, c.wrong], ["wrong", 4]);
    c = j.tryCode(c, "111111");
    assert.equal(c.state, "closed");
    assert.equal(j.tryCode(c, "246810").state, "closed", "even the right one");
    assert.equal(j.tryCode(j.freshCode(), "246810").state, "right");
  });
});

describe("signing in", () => {
  test("one sample pair opens it, and spaces or capitals in the name don’t matter", () => {
    assert.equal(j.signsIn(` ${SAMPLE_SIGN_IN.name.toUpperCase()} `, SAMPLE_SIGN_IN.password), true);
    for (const [name, password] of [[SAMPLE_SIGN_IN.name, "paper kite rivers"], ["rohan.k", SAMPLE_SIGN_IN.password], ["", ""], [SAMPLE_SIGN_IN.name, SAMPLE_SIGN_IN.password.toUpperCase()]]) assert.equal(j.signsIn(name, password), false);
  });
  test("the invented family passes its own rules", () => {
    good(j.nameProblem, [SAMPLE_PARENT.name, SAMPLE_CHILD.firstName]);
    assert.equal(j.emailProblem(SAMPLE_PARENT.email), null);
    assert.equal(j.mobileProblem(SAMPLE_PARENT.mobile), null);
    assert.equal(j.signInNameProblem(SAMPLE_SIGN_IN.name, []), null);
    for (const password of [SAMPLE_SIGN_IN.password, SAMPLE_NEW_PASSWORD]) assert.equal(j.passwordProblem(password, { childName: SAMPLE_CHILD.firstName, signInName: SAMPLE_SIGN_IN.name, mobile: SAMPLE_PARENT.mobile }), null);
    assert.equal(SAMPLE_CHILD.firstName, CHILD.firstName);
  });
});

describe("nothing typed leaves the page (D1, D5, S2)", () => {
  const FILES = readdirSync(new URL("../../components/public/join", import.meta.url)).map((f) => `components/public/join/${f}`);
  const all = FILES.map((f) => [f, read(f)]);
  test("the files are there to be read", () => assert.ok(FILES.length >= 6));
  test("no box has a name, so a form sent early can’t put its words in the address", () => {
    for (const [f, t] of all) for (const [tag] of t.matchAll(/<(?:input|Field|PasswordField)\b[^>]*>/gs)) if (!/type="radio"/.test(tag)) assert.doesNotMatch(tag, /\sname=/, `${f}: ${tag}`);
  });
  test("nothing is sent, and nothing typed is put in an address", () => {
    for (const [f, t] of all) assert.doesNotMatch(t, /fetch\(|XMLHttpRequest|sendBeacon|encodeURI|searchParams|localStorage|sessionStorage|document\\.cookie/, f);
    for (const [f, t] of all) assert.doesNotMatch(t, /(?:push|replace|href=\{?)\(?`[^`]*\$\{(?!s\b|step|next|to\b)/, f);
  });
  test("a password is never handed to what the steps share", () => assert.doesNotMatch(read("lib/join.ts").match(/export type Joining = \{[\s\S]*?\n\};/)[0], /password/i));
  test("a wrong name and a wrong password are answered with the same words", () => assert.equal(j.NOT_TOGETHER.length > 20 && !/no such|not found|wrong password/i.test(j.NOT_TOGETHER), true));
});

describe("what we keep is said the same way everywhere (U2, D7)", () => {
  test("the consent step and the Safety page read one list", () => {
    for (const f of ["app/(public)/safety/page.tsx", "components/public/join/YourSay.tsx"]) assert.match(read(f), /<Kept \/>/, f);
    assert.match(read("components/public/Kept.tsx"), /WE_KEEP\.map\(/);
    assert.ok(WE_KEEP.length >= 6);
  });
  test("the Privacy Notice names every kind of thing on that list", () => {
    const notice = read("app/(public)/privacy/page.tsx");
    for (const word of ["name, email and mobile", "first name, board and class", "sign-in name", "password", "nswers", "messages with the Buddy", "consent"]) assert.match(notice, new RegExp(word), word);
  });
});
