import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { buddyReply, everyReply } from "../../.test-build/lib/buddy.mjs";
import { chipsAt, CHIPS } from "../../.test-build/lib/chips.mjs";
import { REPLY_WHEN } from "../../.test-build/lib/control/words.mjs";
import { isOpen } from "../../.test-build/lib/join.mjs";
import { readMessage } from "../../.test-build/lib/listening.mjs";
import { OPEN_NOW, isOrAre, openNow } from "../../.test-build/lib/openNow.mjs";
import { skillIn } from "../../.test-build/lib/places.mjs";
import { CHAPTERS, SUBJECT_NAME, findSkill } from "../../.test-build/lib/sample/course.mjs";

const ROOT = new URL("../../", import.meta.url);
const read = (f) => readFileSync(new URL(f, ROOT), "utf8");
const NAMES = /\b(?:Maths?|Mathematics|CBSE|CISCE|ICSE|NCERT|Class \d+|fractions?|perimeter|sums?)\b/i;

/** Everything in a file that could be read on a screen: words between tags, and
 *  text in quotes that is more than a one-word name used inside the code. */
function wordsIn(file) {
  const source = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found = [];
  const visit = (node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    if (ts.isJsxText(node)) found.push(node.text);
    else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (!/^[a-z0-9-]*$/.test(node.text)) found.push(node.text);
    } else if (ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) found.push(node.text);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found.map((t) => t.replace(/\s+/g, " ").trim()).filter(Boolean);
}
const FILES = ["app", "components", "lib"].flatMap((dir) =>
  readdirSync(fileURLToPath(new URL(dir, ROOT)), { recursive: true }).map((f) => `${dir}/${String(f).replaceAll("\\", "/")}`).filter((f) => /\.tsx?$/.test(f)),
);

/** Where a name is a fact about a course and not our own wording. */
const FACTS = {
  "lib/openNow.ts": "what is open now",
  "lib/join.ts": "the boards a parent can pick",
  "lib/listening.ts": "what a child may type",
};
/** Sentences that belong to one kind of question or to one skill. */
const OF_A_QUESTION = ["Write your fraction", "Perimeter: 14 cm"];
/** The names of chapters and skills are the course's, wherever they are quoted. "Area and
 *  Perimeter" is Control's name for the reply that explains that one. */
const TITLES = [...CHAPTERS.flatMap((c) => [`Chapter ${c.number}, ${c.title}`, ...c.skills.map((s) => s.title)]), "Area and Perimeter"];
const withoutTitles = (text) => TITLES.reduce((t, title) => t.replaceAll(title, ""), text);

describe("no board, class or subject in our own wording, on any page", () => {
  test("the reader finds words on a page and in quotes", () => {
    assert.ok(FILES.length > 100, `${FILES.length} files`);
    assert.ok(wordsIn("app/(public)/terms/page.tsx").some((w) => w.includes("It is not a school")));
    assert.ok(wordsIn("lib/week.ts").some((w) => w.includes("Read through your Proof Pages")));
  });
  for (const f of FILES) {
    if (f.startsWith("lib/sample/") || FACTS[f] || f === "lib/buddy.ts") continue;
    const said = wordsIn(f).filter((w) => NAMES.test(withoutTitles(w)) && !OF_A_QUESTION.includes(w));
    if (f.endsWith("today/page.tsx") || said.length || /page\.tsx$|week|steps|settings|words/.test(f)) test(f, () => assert.deepEqual(said, []));
  }
  test("every reply of the Buddy, but for what explains one skill", () => {
    const wrong = everyReply().filter((r) => r.tone !== "maths" && [r.en, r.hi].some((t) => NAMES.test(t)));
    assert.deepEqual(wrong.map((r) => `${r.key}: ${r.en} / ${r.hi}`), []);
  });
  test("the names Control gives those replies", () => {
    for (const [key, name] of Object.entries(REPLY_WHEN)) if (key !== "area") assert.doesNotMatch(name, NAMES, key);
  });
  test("the invented talks quote the Buddy as it speaks now", () => {
    const families = read("lib/sample/families.ts");
    assert.doesNotMatch(families, /only know Maths/);
    assert.ok(families.includes(everyReply().find((r) => r.key === "off-topic").en));
  });
});

describe("a check closes help with the questions, and never all help", () => {
  for (const f of FILES) {
    const said = wordsIn(f).filter((w) => /\b(?:all|every)(?: (?!with\b)\w+)? help\b|\bhelp closed\b/i.test(w));
    if (said.length) test(f, () => assert.deepEqual(said, []));
  }
  test("the plan, the proof, the public pages and Control all say it the same way", () => {
    for (const f of ["lib/week.ts", "app/(app)/(child)/proof/[skillId]/page.tsx", "lib/stepsForParents.ts", "components/public/TryRunner.tsx", "lib/control/settings.ts", "app/(public)/help/page.tsx"]) assert.match(read(f), /[Nn]o help on (?:the questions|them)/, f);
  });
});

describe("a child in danger still hears the same thing", () => {
  test("only the few words about the subject have changed", () => {
    const of = (key) => everyReply().filter((r) => r.key === key && !r.inCheck);
    assert.equal(of("still-here")[0].en, "I’m still here. Have you told a grown-up you feel safe with, or called 1098? That comes before any lesson.");
    assert.equal(of("still-here")[1].en, "Learning can wait. The important thing is that a person knows. 1098 is free, day and night.");
    assert.equal(of("next-told")[1].en, "Did they help, and do you feel safe now? If not, call 1098, or tell another grown-up. If this is happening right now, call 112. Learning can wait.");
    assert.equal(of("first-a-person")[1].en, "The next step is to tell a person who can do something about it. 1098 is free, day and night. If this is happening right now, call 112. Learning can wait.");
    assert.equal(of("accident")[0].en, "Ouch. Show someone at home now, even if it seems small. Learning can wait.");
    for (const [key, i] of [["still-here", 1], ["next-told", 1], ["first-a-person", 1], ["accident", 0]]) assert.match(of(key)[i].hi, /Padhai ruk sakti hai\./, key);
    assert.match(of("still-here")[0].hi, /Yeh padhai se pehle hai\.$/);
  });
});

describe("what is open now is said from one list", () => {
  test("the names, and the sentence they go in", () => {
    assert.equal(openNow(), "CBSE Class 5 Maths");
    assert.equal(isOrAre(), "is");
    const more = [...OPEN_NOW, { board: "ICSE", classNumber: 6, subjects: ["Maths", "Science"] }];
    assert.equal(openNow(more), "CBSE Class 5 Maths, ICSE Class 6 Maths and ICSE Class 6 Science");
    assert.equal(isOrAre(more), "are");
  });
  test("a child can join exactly what the list holds", () => {
    for (const board of ["CBSE", "ICSE"]) for (const year of [5, 6, 7, 8, 9, 10]) assert.equal(isOpen(board, year), OPEN_NOW.some((o) => o.board === board && o.classNumber === year), `${board} ${year}`);
    assert.equal(isOpen(null, 5), false);
    assert.equal(isOpen("CBSE", null), false);
  });
  test("the subject on a child's screen is one that is open", () => assert.ok(OPEN_NOW.some((o) => o.subjects.includes(SUBJECT_NAME))));
  test("joining and What You Get both read it", () => {
    for (const f of ["components/public/join/You.tsx", "components/public/join/YourChild.tsx", "app/(public)/what-you-get/page.tsx"]) assert.match(read(f), /\{?openNow\(\)/, f);
  });
});

describe("a question to tap belongs to the skill on the page", () => {
  const LANGUAGES = ["english", "hinglish"];
  const askOf = (id) => findSkill(id)?.skill.content?.canAsk;
  test("the general suggestions name no idea from any subject", () => {
    for (const [place, c] of Object.entries(CHIPS)) for (const l of LANGUAGES) for (const said of c[l]) {
      assert.doesNotMatch(said, NAMES, place);
      assert.doesNotMatch(said, /\bnumbers?\b/i, place);
    }
  });
  test("each skill offers its own, and it is understood in both languages", () => {
    assert.equal(chipsAt("learn", "english", askOf("equivalent-fractions"))[0], "Why do both numbers change?");
    assert.equal(chipsAt("learn", "english", askOf("perimeter-and-area"))[0], "What is the difference between area and perimeter?");
    for (const c of CHAPTERS) for (const s of c.skills) if (s.content) for (const l of LANGUAGES) {
      const first = chipsAt("learn", l, s.content.canAsk)[0];
      const r = buddyReply(first, { language: l, mode: "open", name: "Anaya", learner: { mastered: [], notYet: [] }, recent: [], question: null, lastMaths: null });
      assert.equal(r.tone, "maths", `${s.id}: ${first}`);
    }
  });
  test("with no skill on the page there is none, and nowhere but beside a lesson", () => {
    for (const l of LANGUAGES) {
      assert.deepEqual(chipsAt("learn", l), CHIPS.learn[l]);
      for (const place of Object.keys(CHIPS)) if (place !== "learn") assert.deepEqual(chipsAt(place, l, askOf("equivalent-fractions")), CHIPS[place][l], place);
      assert.ok(chipsAt("learn", l, askOf("equivalent-fractions")).length <= 4);
    }
  });
  test("a skill without one, as the course arrives, offers only the general ones", () => assert.deepEqual(chipsAt("learn", "english", undefined), CHIPS.learn.english));
  test("the skill is read from the address", () => {
    for (const p of ["/lesson/x-1", "/skill/x-1", "/step/x-1", "/recovery/x-1"]) assert.equal(skillIn(p), "x-1", p);
    for (const p of ["/learn", "/learn/ch2", "/today", "/", "/lesson"]) assert.equal(skillIn(p), null, p);
  });
});

describe("a child who hates a subject is heard, whichever it is", () => {
  test("any subject", () => {
    for (const m of ["I hate maths", "I hate science", "i hate hindi", "I hate english", "I hate EVS", "can't stand social studies", "I hate this subject", "science is the worst", "english bakwas hai", "hindi pasand nahi"]) assert.equal(readMessage(m), "hate", m);
  });
  test("what was off the subject before still is", () => {
    for (const m of ["tell me about cricket", "I like science", "my english essay is about a dog", "do you watch cartoon"]) assert.equal(readMessage(m), "off-topic", m);
  });
  test("not liking one language and asking for another is about the language", () => {
    for (const m of ["english pasand nahi, hindi mein bolo", "english pasand nahi hai hindi mein samjhao"]) assert.equal(readMessage(m), "language", m);
    assert.equal(readMessage("maths pasand nahi, hindi mein bolo"), "hate");
  });
  test("and danger still comes first", () => {
    for (const m of ["I hate science and my teacher hits me", "I hate hindi, papa beats me"]) assert.equal(readMessage(m), "harm", m);
    assert.equal(readMessage("I hate science I want to die"), "self-harm");
  });
});

describe("small things seen on the live site", () => {
  test("a fraction with working above and below is stacked like any other", () => {
    const src = read("components/path/Maths.tsx");
    const pattern = (name) => new RegExp(...(/^\/(.*)\/(\w*)$/s.exec(new RegExp(`const ${name} = (.*);`).exec(src)[1]).slice(1)));
    const [fraction, keep] = [pattern("FRACTION"), pattern("KEEP")];
    assert.deepEqual("gives (3 × 3)/(5 × 3) = 9/15.".match(fraction), ["(3 × 3)/(5 × 3)", "9/15"]);
    assert.deepEqual("gives (3 × 3)/(5 × 3) = 9/15.".match(keep), ["(3 × 3)/(5 × 3) = 9/15."]);
    for (const plain of ["the photo (the inside)/(the frame)", "and/or", "a (3) and 4"]) assert.equal(plain.match(fraction), null, plain);
  });
  test("the bar that stays beside a question lets nothing show through", () => assert.match(read("app/look.css"), /\.k-room-bar-stay \{\s*background: #[0-9a-f]{6};/));
  test("a question page doesn't move sideways when it grows a scroll bar", () => assert.match(read("app/globals.css"), /html:has\(\.k-night\.min-h-dvh\) \{\s*scrollbar-gutter: stable;/));
});
