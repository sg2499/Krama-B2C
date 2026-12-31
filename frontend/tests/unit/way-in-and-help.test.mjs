// Joining, a forgotten password, the account and Talk to Someone in the new look,
// 30 Dec 2026. The look changed and the rules did not: nothing is chosen for a
// parent, no answer is pressed on them, and a child who needs a person hears
// what each number is for.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import * as j from "../../.test-build/lib/join.mjs";
import { CALLS, TALK_TO_SOMEONE } from "../../.test-build/lib/plain.mjs";
import { PUBLIC_PAGES, isNight, isWayIn } from "../../.test-build/lib/publicPages.mjs";
import { WE_KEEP } from "../../.test-build/lib/weKeep.mjs";

const root = new URL("../../", import.meta.url);
const read = (f) => readFileSync(new URL(f, root), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const css = readFileSync(new URL("app/look.css", root), "utf8");
const under = (dir) => readdirSync(new URL(dir, root), { recursive: true }).map((f) => `${dir}/${String(f).replaceAll("\\", "/")}`).filter((f) => f.endsWith(".tsx"));
const YOUR_SAY = read("components/public/join/YourSay.tsx");
const TALK = read("components/shell/TalkToSomeone.tsx");
const CALL_BLOCKS = read("components/shell/Calls.tsx");
const KEPT_LIST = read("components/public/Kept.tsx");

describe("which public pages open on the night", () => {
  test("every public page does, and only some of them are the way in", () => {
    for (const p of ["/", "/sign-in", "/forgotten-password", "/forgotten-password/code", "/forgotten-password/new", "/forgotten-password/done", ...j.JOIN_STEPS.map((s) => s.href)]) assert.ok(isNight(p), p);
    for (const p of PUBLIC_PAGES.map((x) => x.href).filter((p) => p !== "/sign-in")) assert.ok(isNight(p) && !isWayIn(p), p);
    for (const p of ["/nothing-here", "/helpful", "/terms/old"]) assert.ok(!isNight(p), p);
    for (const p of ["/joining", "/sign-in-help", "/forgotten-passwords"]) assert.ok(!isWayIn(p), p);
    assert.ok(!isWayIn("/"));
  });
  test("one place decides it", () => {
    for (const f of ["components/public/PublicHeader.tsx", "components/public/OutlineStrip.tsx"]) assert.match(read(f), /isWayIn\(/, f);
    for (const f of under("components/public").concat("app/(public)/layout.tsx")) assert.doesNotMatch(read(f), /\/\^\\\/\(\?:join|path === "\/sign-in"/, f);
  });
  test("where there is something to type, the page says first that nothing is sent or kept", () => {
    assert.match(read("components/public/OutlineStrip.tsx"), /\{typing \? "Krama Home isn’t open yet, and nothing you type is sent or kept\. Please don’t type real details\."/);
    const layout = read("app/(public)/layout.tsx");
    assert.ok(layout.indexOf("<OutlineStrip />") < layout.indexOf("<main"));
  });
});

describe("the parent's consent", () => {
  test("nothing is chosen when the page opens, and only the parent's own answer is ever shown as chosen", () => {
    const { account, buddy } = j.freshJoining().consent;
    assert.deepEqual([account, buddy], [false, null]);
    assert.doesNotMatch(YOUR_SAY, /defaultChecked/);
    assert.deepEqual([...YOUR_SAY.matchAll(/checked=\{([^}]*)\}/g)].map(([, x]) => x), ["j.consent.account", "j.consent.buddy === value"]);
  });
  test("they are a real tick box and real radio buttons", () => {
    assert.match(YOUR_SAY, /type="checkbox"/);
    assert.match(YOUR_SAY, /type="radio"/);
    assert.match(YOUR_SAY, /role="radiogroup"/);
  });
  test("Yes and No are drawn by the same lines, whatever they say", () => {
    const at = YOUR_SAY.indexOf("BUDDY_CHOICES.map(");
    const each = YOUR_SAY.slice(at, YOUR_SAY.indexOf("))}", at));
    assert.doesNotMatch(each, /"yes"|"no"|value === "|index|\bi ===/);
    // Nor does the look know one from the other.
    for (const [rule] of css.matchAll(/\.k-two[^{]*\{/g)) assert.doesNotMatch(rule, /first|last|nth/, rule);
  });
  test("no picture of the Buddy stands beside the question", () => assert.doesNotMatch(YOUR_SAY, /Buddy(?:Face|Large|Says)|<Image/));
  test("what we keep is the one list, every thing with its reason, not a word dropped", () => {
    assert.match(YOUR_SAY, /<Kept \/>/);
    assert.match(KEPT_LIST, /WE_KEEP\.map\(/);
    assert.match(YOUR_SAY, /\{WE_NEVER_ASK\}/);
    assert.match(YOUR_SAY, /BUDDY_FACTS\.map\(/);
    // The page takes one comma off the end and gives the reason a capital.
    for (const { what, why } of WE_KEEP) {
      assert.match(what, /[^,],$/);
      assert.match(why, /^[a-z].*\.$/);
    }
  });
  test("the lawyer's draft note and what is not decided are still said", () => {
    assert.match(YOUR_SAY, /<DraftNote[^>]*>\{LAWYER\}/);
    assert.match(YOUR_SAY, /Not Decided Yet\.<\/strong> How we check that the person agreeing is an adult\./);
  });
});

describe("the climb of joining", () => {
  test("has five steps, and the page after them is not one", () => {
    assert.deepEqual(j.JOIN_STEPS.map((s) => s.id), ["you", "confirm", "your-say", "your-child", "sign-in", "ready"]);
    const step = read("components/public/join/Step.tsx");
    assert.match(step, /JOIN_STEPS\.filter\(\(s\) => s\.id !== "ready"\)/);
    assert.match(step, /aria-current=\{i === at \? "step" : undefined\}/);
  });
  test("a step that isn't open yet shows nothing of itself", () => {
    const step = read("components/public/join/Step.tsx");
    assert.ok(step.indexOf("if (!open)") < step.lastIndexOf("{children}"));
  });
});

describe("Talk to Someone", () => {
  test("each number says what it is for, on the block that calls it", () => {
    assert.deepEqual(CALLS.map((c) => c.number), ["1098", "112"]);
    assert.match(CALLS[0].why, /free.*day and night.*for children/);
    assert.match(CALLS[1].why, /danger right now/);
    const link = CALL_BLOCKS.slice(CALL_BLOCKS.indexOf("<a "), CALL_BLOCKS.indexOf("</a>"));
    assert.match(link, /href=\{`tel:\$\{number\}`\}/);
    for (const part of ["{number}", "{why}", "Call"]) assert.ok(link.includes(part), part);
    assert.doesNotMatch(link, /aria-label/, "another name would hide the words from a child who hears the page");
  });
  test("the page and the window say the same", () => {
    for (const name of ["TalkPage", "TalkWords"]) {
      const at = TALK.indexOf(`export function ${name}`);
      const body = TALK.slice(at, TALK.indexOf("\n}\n", at));
      for (const key of Object.keys(TALK_TO_SOMEONE).filter((k) => k !== "title")) assert.match(body, new RegExp(`WORDS\\.${key}\\b`), `${name} ${key}`);
      assert.match(body, /<Calls/, name);
    }
  });
  test("no smiling Buddy stands beside the numbers", () => assert.match(read("components/buddy/BuddyDock.tsx"), /\["\/buddy", "\/talk-to-someone"\]\.includes\(path\)/));
});

describe("the account", () => {
  const page = read("app/(app)/(child)/account/page.tsx");
  test("the badge says what is so, and Krama's pause is never called the parent's No", () => {
    assert.match(page, /buddyNow === "krama-off" \? "Off for Now" : buddy === "on" \? "On" : "Off"/);
    assert.match(page, /Your own answer is \$\{answer\}, and it is kept\./);
  });
  test("every one of a parent's actions still asks for the code first", () => {
    assert.equal([...page.matchAll(/\{ id: "/g)].length, 6);
    assert.match(page, /onClick=\{\(\) => setAction\(a\)\}/);
    assert.match(page, /state === "open" && action\.id === "buddy"/);
  });
  test("turning the Buddy off, or leaving it, are drawn alike", () => {
    const s = read("app/(app)/(child)/account/BuddySwitch.tsx");
    assert.equal([...s.matchAll(/className="k-two/g)].length, 2);
    for (const [group] of s.matchAll(/k-two[\s\S]*?<\/div>/g)) assert.equal([...group.matchAll(/<button type="button" onClick=/g)].length, 2);
  });
});

test("Krama Control has the same windows and boxes as the home now (30 Dec)", () => {
  const files = ["components/control", "components/desk"].flatMap(under);
  for (const f of files) for (const [tag] of read(f).replaceAll("=>", "").matchAll(/<(?:Modal|Field|PasswordField|CodeInput)\b[^>]*>/g)) assert.match(tag, /look="home"|\btall\b|\blarge\b/, `${f}: ${tag}`);
});
