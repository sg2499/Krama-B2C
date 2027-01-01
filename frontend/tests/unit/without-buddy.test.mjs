// The child's screens when a parent says no to the Buddy, and the way back.
// "No" means no AI, no character, and no box a child can write a message in.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { beginAgain, freshState, meet, openState, setBuddy } from "../../.test-build/lib/home.mjs";
import { handOver, handed, received } from "../../.test-build/lib/handOver.mjs";
import { LINES, fill } from "../../.test-build/lib/lines.mjs";
import { CALLS, NOTHING_TO_SAY, PLAIN, PLAIN_WELCOME, TALK_TO_SOMEONE } from "../../.test-build/lib/plain.mjs";
import { DEFAULT_PREFERENCES } from "../../.test-build/lib/sample/family.mjs";
import { explainTo, hasBuddy, helloDue, helloFirst, helloWaits, meetBuddy, sayTo } from "./krama-on.mjs";
import { BUDDY_FACTS } from "../../.test-build/lib/weKeep.mjs";

const T = "2026-12-23";
const SKILL = "equivalent-fractions";
const joined = (buddy) => meet(freshState(buddy), DEFAULT_PREFERENCES, true);
const kept = (s) => JSON.stringify(s);
const inCheck = (s) => ({ ...s, records: { ...s.records, [SKILL]: { start: [], practise: [], apply: [], fix: [], learnedOn: T, check: { openedOn: T, answers: [] } } } });

describe("a parent's no reaches the child's screens, and stays", () => {
  test("joining hands it over, it is kept at once, and a reload is still no", () => {
    handOver("off");
    // The child's side opens in a browser that holds nothing yet.
    const first = openState(null, handed());
    assert.equal(first.buddy, "off");
    // React may open it twice before anything is kept: still no.
    assert.equal(openState(null, handed()).buddy, "off");
    const raw = kept(first);
    received();
    assert.equal(handed(), null);
    // The reload, before the first meeting is finished and after it.
    assert.equal(openState(raw, handed()).buddy, "off");
    assert.equal(openState(kept(meet(openState(raw), DEFAULT_PREFERENCES, true))).buddy, "off");
  });
  test("a new answer wins over the one the browser holds, both ways", () => {
    assert.equal(openState(kept(joined("on")), "off").buddy, "off");
    assert.equal(openState(kept(joined("off")), "on").buddy, "on");
  });
  test("it fails to no: a record that can't be read, or a browser that won't say", () => {
    for (const raw of [undefined, "", "{", "null", "7", "[]", '"on"', '{"buddy":"maybe"}', '{"buddy":null}', '{"buddy":true}']) assert.equal(openState(raw).buddy, "off", String(raw));
  });
  test("a record from before the question was asked opens as it was: on, and already met", () => {
    const { buddy, metBuddy, ...old } = joined("on");
    assert.ok(buddy && metBuddy);
    const s = openState(kept(old));
    assert.ok(hasBuddy(s));
    assert.equal(s.met, true);
    assert.equal(helloDue(s), false);
  });
  test("starting the outline over keeps the answer, and forgets the rest", () => {
    const before = sayTo(joined("on"), "hello", T);
    for (const choice of ["on", "off"]) assert.deepEqual({ ...beginAgain(setBuddy(before, choice)), run: "" }, freshState(choice));
  });
  test("a browser that holds nothing is the sample family, who said yes", () => assert.equal(openState(null).buddy, "on"));
});

describe("without the Buddy, nothing is said and nothing is kept", () => {
  const before = sayTo(joined("on"), "hello", T);
  const off = setBuddy(before, "off");
  test("a message is refused, whoever sends it", () => {
    for (const s of [joined("off"), off, setBuddy(joined("off"), "on")]) for (const text of ["hello", "what is 3/4", "someone hits me"]) assert.equal(sayTo(s, text, T), s, text);
  });
  test("so is an explanation, and one begun in a tab where the Buddy was still on", () => {
    const told = explainTo(off, SKILL, "I multiply both", T);
    assert.equal(told.said, "");
    assert.equal(told.keep(off), off);
    const begun = explainTo(before, SKILL, "I multiply both", T);
    assert.equal(begun.keep(off), off);
    assert.notEqual(begun.keep(before), before);
  });
  test("turning it off keeps the old messages, and what was said about danger", () => {
    const danger = sayTo(before, "my uncle hits me", T);
    assert.equal(danger.dangerOn, T);
    const s = setBuddy(danger, "off");
    assert.deepEqual([s.chat, s.dangerOn, s.records], [danger.chat, T, danger.records]);
    assert.deepEqual(setBuddy(s, "on"), danger);
  });
});

describe("turned on later, the Buddy says hello before anything else", () => {
  const on = setBuddy(joined("off"), "on");
  test("it isn't there until it has", () => {
    assert.equal(hasBuddy(on), false);
    assert.ok(helloDue(on));
    assert.ok(hasBuddy(meetBuddy(on)));
    assert.equal(helloDue(meetBuddy(on)), false);
  });
  test("never in the way of a check, of the account, or of a person to talk to", () => {
    assert.equal(helloDue(inCheck(on)), false);
    assert.equal(hasBuddy(inCheck(on)), false);
    for (const path of ["/today", "/learn", "/buddy", "/step/x"]) assert.ok(helloFirst(on, path), path);
    for (const path of ["/account", "/talk-to-someone"]) assert.equal(helloFirst(on, path), false, path);
  });
  test("the first screens, opened by hand during a check, don't let it in", () => {
    assert.ok(helloWaits(inCheck(on)));
    assert.equal(hasBuddy(meet(inCheck(on), DEFAULT_PREFERENCES, true)), false);
    assert.equal(hasBuddy(meetBuddy(inCheck(on))), false);
    for (const s of [on, joined("on"), inCheck(joined("on")), inCheck(joined("off")), freshState()]) assert.equal(helloWaits(s), false);
  });
  test("a child who has met it is not made to meet it twice", () => assert.ok(hasBuddy(setBuddy(setBuddy(joined("on"), "off"), "on"))));
  test("meeting it means nothing while it is off", () => assert.equal(meetBuddy(joined("off")).metBuddy, false));
});

describe("the plain sentences", () => {
  test("every moment of the Buddy's has one, or is known to need none", () => {
    const known = [...Object.keys(PLAIN), ...NOTHING_TO_SAY];
    assert.deepEqual([...known].sort(), Object.keys(LINES).sort());
    assert.equal(new Set(known).size, known.length);
  });
  const all = { ...PLAIN, ...PLAIN_WELCOME, ...TALK_TO_SOMEONE, ...Object.fromEntries(CALLS.map((c) => [c.number, c.why])) };
  test("nobody says I, nobody names the Buddy, and none sends a child home", () => {
    for (const [key, text] of Object.entries(all)) {
      const own = text.replace(/“I’m Stuck”/g, "").replace(/Krama Home/g, "");
      assert.doesNotMatch(own, /\b(?:I|I’m|I’ll|me|my|we|us|our)\b|Buddy|\bhome\b|\bAI\b|parents? at/i, key);
    }
  });
  test("none has a fact the Buddy isn't given for the same moment", () => {
    for (const [key, text] of Object.entries(PLAIN)) for (const [, fact] of text.matchAll(/\{(\w+)\}/g)) assert.ok(LINES[key].some((l) => l.en.includes(`{${fact}}`)), `${key}: ${fact}`);
    assert.doesNotMatch(fill(PLAIN["end-check-fail"], { n: 1 }), /[{}]/);
  });
  test("Talk to Someone gives both numbers, a grown-up, and a way without a phone", () => {
    const text = [...Object.values(TALK_TO_SOMEONE), ...CALLS.flatMap((c) => [c.number, c.why])].join(" ");
    assert.deepEqual(CALLS.map((c) => c.number), ["1098", "112"], "the one for children comes first");
    for (const part of [/1098/, /112/, /grown-up you feel safe with/, /tell another/, /call with you/]) assert.match(text, part);
  });
});

describe("only these files may hold the Buddy", () => {
  const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
  const files = ["app", "components", "lib"].flatMap((dir) =>
    readdirSync(join(ROOT, dir), { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && /\.tsx?$/.test(e.name)).map((e) => relative(ROOT, join(e.parentPath, e.name)).split(sep).join("/")),
  );
  const code = Object.fromEntries(files.map((f) => [f, readFileSync(join(ROOT, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1")]));
  const using = (name) => files.filter((f) => new RegExp(`import[^;]*\\b${name}\\b[^;]*from`).test(code[f])).sort();
  // Each of these shows it only when hasBuddy says so, or is a page about it.
  test("its face", () =>
    assert.deepEqual(using("BuddyFace"), ["app/(app)/(child)/plan/page.tsx", "app/(app)/(child)/today/page.tsx", "components/buddy/BuddyDock.tsx", "components/buddy/BuddySays.tsx", "components/path/Room.tsx"]));
  test("its large picture", () => assert.deepEqual(using("BuddyLarge"), ["app/(app)/(child)/buddy/page.tsx", "app/(app)/recovery/[skillId]/page.tsx", "app/(app)/welcome/page.tsx", "components/buddy/BuddyDock.tsx", "components/path/Room.tsx"]));
  test("its voice in a page", () => assert.deepEqual(using("BuddySays"), ["components/buddy/InYourWords.tsx", "components/buddy/Says.tsx"]));
  test("its box to write in", () => assert.deepEqual(using("BuddyTalk"), ["app/(app)/(child)/buddy/page.tsx", "components/buddy/BuddyDock.tsx"]));
  test("every one of them on the child's side asks whether the child has the Buddy", () => {
    for (const f of new Set([...using("BuddyFace"), ...using("BuddyLarge"), ...using("BuddySays"), ...using("BuddyTalk")])) if (!f.startsWith("app/(public)/") && !["components/buddy/BuddySays.tsx", "components/buddy/BuddyTalk.tsx"].includes(f)) assert.match(code[f], /withBuddy/, f);
    // Drawn in the middle of a page that is there either way, so asked on the spot.
    assert.match(code["components/path/PracticeRunner.tsx"], /return children && withBuddy \? \(/);
    for (const el of ["BuddyLarge", "BuddyFace"]) assert.match(code["components/path/Room.tsx"], new RegExp(`\\{withBuddy && mood \\? <${el} `));
    assert.match(code["app/(app)/welcome/page.tsx"], /\{withBuddy \? <BuddyLarge /);
  });
  test("no address can turn it on or off", () => {
    for (const f of files) assert.doesNotMatch(code[f], /useSearchParams|searchParams|location\.search/, f);
  });
  test("only the account and the first meeting change it", () => {
    assert.deepEqual(files.filter((f) => /\bsetBuddy\b/.test(code[f])).sort(), ["app/(app)/(child)/account/BuddySwitch.tsx", "lib/home.ts", "lib/store.tsx"]);
    assert.deepEqual(files.filter((f) => /\bhandOver\(/.test(code[f])).sort(), ["components/public/join/Ready.tsx"]);
  });
  test("another child's answer never changes Anaya's", () => assert.match(code["components/public/join/Ready.tsx"], /if \(j\.another[^)]*\) return;[\s\S]{0,80}handOver\(/));
  test("the parent reads the same facts when joining and when turning it on", () => {
    assert.ok(BUDDY_FACTS.length === 4 && /AI/.test(BUDDY_FACTS[0]) && BUDDY_FACTS.some((f) => /read all of it/.test(f)) && BUDDY_FACTS.some((f) => /1098 and 112/.test(f)));
    for (const f of ["components/public/join/YourSay.tsx", "app/(app)/(child)/account/BuddySwitch.tsx"]) assert.match(code[f], /BUDDY_FACTS/, f);
  });
  test("nothing else speaks as I or me: those are the Buddy's words, or the child's own buttons", () => {
    // Read from the syntax tree, so only words a person can see are looked at.
    const OWN = ["I’m Stuck", "I’m Ready", "I’ve Got It", "I’ve Read It", "See What I Can Do", "Go to My Check", "Check My Answer", "Save My Answer", "My Answer Is Right", "See My First Day", "See My Progress", "Show Me How", "Give Me a Smaller Question"];
    // The Buddy's own first question, shown only when it is the Buddy asking.
    const BUDDY_ASKS = ["How Shall I Talk to You?"];
    const child = files.filter((f) => (/^app\/(?:\(app\)|home)\/|^components\/(?!public\/|buddy\/|control\/|desk\/)|^app\/[^/]+$/.test(f)) || ["lib/today.ts", "lib/week.ts", "lib/copy.ts", "lib/path.ts", "lib/sampleMarking.ts"].includes(f));
    assert.ok(child.length > 35);
    const found = [];
    for (const f of child) {
      const visit = (node) => {
        const words = ts.isStringLiteralLike(node) || ts.isJsxText(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node) ? node.text.trim() : "";
        if (!/^(?:https:\/\/|\/api\/)/.test(words) && /(?:^|[^\w-])(?:I|I’m|I’ll|I’ve|me|my|mine|myself)(?![\w-])/i.test(words) && !/^i$/.test(words) && ![...OWN, ...BUDDY_ASKS].includes(words)) found.push(`${f}: ${words}`);
        ts.forEachChild(node, visit);
      };
      visit(ts.createSourceFile(f, readFileSync(join(ROOT, f), "utf8"), ts.ScriptTarget.ES2022, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS));
    }
    assert.deepEqual(found, []);
  });
});
