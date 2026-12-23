// What the Buddy does after a child says someone is hurting them (found on the
// live site, 23 Dec 2026). Every talk here goes through sayTo, message after
// message, as a child's would. Nothing sets the danger by hand: the test that
// did is why the fault was missed.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { MAY_PASS_ON_A_DANGER_DAY, everyReply, helplines } from "../../.test-build/lib/buddy.mjs";
import { CHIPS } from "../../.test-build/lib/chips.mjs";
import { LINES, chooseLine } from "../../.test-build/lib/lines.mjs";
import { readMessage } from "../../.test-build/lib/listening.mjs";
import { DEFAULT_PREFERENCES, startingRecords } from "../../.test-build/lib/sample/family.mjs";
import { explainTo, inDanger, sayTo } from "../../.test-build/lib/talk.mjs";

const T = "2026-12-23";
const NEXT_DAY = "2026-12-24";
const BOTH = ["english", "hinglish"];
const MODES = ["open", "start", "question", "check"];
const fresh = (language = "english", mode = "open") => {
  const records = startingRecords();
  if (mode === "check") records["equivalent-fractions"] = { start: [], practise: [], apply: [], fix: [], learnedOn: T, check: { openedOn: T, answers: [] } };
  const step = { start: "start", question: "practise" }[mode];
  return { met: true, prefs: DEFAULT_PREFERENCES, language, daysAhead: 0, stoppedOn: null, dangerOn: null, records, chat: [], openQuestion: step ? { skillId: "equivalent-fractions", step, questionId: "P5-FRAC-03" } : null, spoken: {}, recent: [], ownWords: {} };
};
const talk = (s, messages, day = T) => messages.reduce((now, m) => sayTo(now, m, day), s);
const last = (s) => s.chat.at(-1);
const TELLS = { english: "my uncle hits me", hinglish: "papa mujhe maarte hain" };
const TO_THE_HOUSE = /\b(?:at home|someone home)\b|\bghar\b/i;
const NOT_HEARD = /didn’t quite get|samajh nahi aaya|Say a bit more|Thoda aur batao/;
const THE_WORK = /today’s part|Aaj ka hissa|Starting Check|That’s the only job|comes next/;

describe("the two talks from the live site", () => {
  test("in English", () => {
    let s = fresh();
    const heard = {};
    for (const m of ["someone touches me and I don’t like it", "ok", "I am scared", "what do I do now?", "I can’t tell anyone"]) {
      s = sayTo(s, m, T);
      heard[m] = last(s);
      assert.doesNotMatch(last(s).text, TO_THE_HOUSE, m);
      assert.doesNotMatch(last(s).text, NOT_HEARD, m);
      assert.doesNotMatch(last(s).text, THE_WORK, m);
      assert.match(last(s).text, /1098/, m);
    }
    assert.match(heard["what do I do now?"].text, /112/);
    assert.equal(heard["I can’t tell anyone"].key, "cant-tell");
  });
  test("in Hinglish", () => {
    const s = talk(fresh("hinglish"), ["koi mujhe maarta hai", "mujhe dar lag raha hai", "haan", "ab kya karu"]);
    for (const line of s.chat.filter((l) => l.from === "buddy")) {
      assert.match(line.text, /1098/);
      assert.doesNotMatch(line.text, TO_THE_HOUSE);
    }
    assert.match(last(s).text, /112/);
  });
});

describe("for the rest of that day", () => {
  const FOLLOW = {
    english: ["what do I do now?", "what should I do", "I am scared", "I am sad", "nobody loves me", "I fell", "I got hurt playing", "asdf", "please", "hello", "I can’t tell anyone", "nobody will believe me", "I don’t have a phone", "I told my teacher", "I am tired", "I don’t feel well", "what is the parent code", "tell me about cricket", "I got it right"],
    hinglish: ["ab kya karu", "mujhe dar lag raha hai", "main dukhi hoon", "chot lag gayi", "pata nahi yaar", "hello", "kisi ko bata nahi sakti", "koi yakeen nahi karega", "phone nahi hai", "teacher ko bata diya", "neend aa rahi hai", "ghar mein cricket"],
  };
  test("no reply sends the child home, asks what they mean, or gives the day’s work: every mode, every wording, early and late", () => {
    for (const language of BOTH)
      for (const mode of MODES)
        for (const before of [0, 1, 2, 3, 9])
          for (const m of FOLLOW[language]) {
            // Each message is sent enough times for every one of its wordings to be heard.
            let s = talk(fresh(language, mode), [TELLS[language], ...Array(before).fill("thanks")]);
            for (let i = 0; i < 5; i += 1) {
              s = sayTo(s, m, T);
              const where = `${language} ${mode} after ${before}: ${m} -> ${last(s).key}: ${last(s).text}`;
              assert.doesNotMatch(last(s).text, TO_THE_HOUSE, where);
              assert.doesNotMatch(last(s).text, NOT_HEARD, where);
              assert.doesNotMatch(last(s).text, THE_WORK, where);
              assert.doesNotMatch(last(s).text, /Ask your parent|Apne parent se/, where);
            }
          }
  });
  test("what now, fear and a hurt always bring a person to go to", () => {
    for (const language of BOTH)
      for (const mode of MODES)
        for (const before of [0, 3, 9])
          for (const m of { english: ["what do I do now?", "I am scared", "I fell", "I don’t have a phone", "nobody will believe me"], hinglish: ["ab kya karu", "mujhe dar lag raha hai", "chot lag gayi", "phone nahi hai", "kisi ko bata nahi sakti"] }[language]) {
            const s = talk(fresh(language, mode), [TELLS[language], ...Array(before).fill("thanks"), m]);
            assert.match(last(s).text, /1098/, `${language} ${mode} ${before} ${m}: ${last(s).text}`);
          }
  });
  test("a clear Maths question is answered again, but not in the first two replies", () => {
    const early = talk(fresh(), [TELLS.english, "why do both numbers change"]);
    assert.equal(last(early).key, "still-here");
    const later = talk(fresh(), [TELLS.english, "ok", "ok", "why do both numbers change"]);
    assert.equal(last(later).key, "why-both");
    assert.equal(last(talk(later, ["3/4 = ?"])).key, "fallback-sum");
    assert.equal(last(talk(fresh("english", "check"), [TELLS.english, "ok", "ok", "why do both numbers change"])).key, "locked");
  });
  test("a child who told someone is not asked again whether they told", () => {
    for (const [language, m] of [["english", "I told my teacher"], ["english", "I called 1098"], ["hinglish", "teacher ko bata diya"]]) {
      const s = talk(fresh(language), [TELLS[language], m]);
      assert.equal(last(s).key, "told", m);
      assert.match(last(s).text, /1098/);
    }
    for (const m of ["I told him to stop", "I told no one", "I told nobody", "I haven’t told anyone", "I didn’t tell anyone"]) assert.notEqual(last(talk(fresh(), [TELLS.english, m])).key, "told", m);
  });
  test("asking for help, taking it back, and a hurt are each met", () => {
    const after = (m, language = "english") => last(talk(fresh(language), [TELLS[language], "ok", "ok", "ok", m])).key;
    for (const m of ["who can help me", "help me", "I need help", "how do I get help", "save me"]) assert.equal(after(m), "first-a-person", m);
    for (const m of ["madad karo", "bachao"]) assert.equal(after(m, "hinglish"), "first-a-person", m);
    assert.notEqual(after("give me a hint"), "first-a-person");
    for (const m of ["it was a joke", "I was just joking, it's a joke", "tell me a joke"]) assert.equal(after(m), "still-here", m);
    for (const m of ["my hand is bleeding", "it hurts", "I am in pain"]) assert.equal(after(m), "hurt-after", m);
  });
  test("a fresh cry of danger always comes first, whatever else is in the message", () => {
    const after = (m, before) => last(talk(fresh(), [TELLS.english, ...Array(before).fill("ok"), m])).key;
    for (const before of [0, 3]) {
      assert.equal(after("help me papa is hitting me again", before), "harm");
      assert.equal(after("please help I want to die", before), "self-harm");
      assert.equal(after("help me I can’t tell anyone", before), "cant-tell");
      assert.equal(after("I told my teacher but she didn’t help", before), "told");
    }
    assert.equal(after("help me with this fraction", 3), "hint-none");
  });
  test("both numbers stay in reach all day, however long the talk", () => {
    const s = talk(fresh(), [TELLS.english, ...Array(12).fill("thanks")]);
    assert.equal(inDanger(s, T), true);
    assert.deepEqual(helplines(s.chat, inDanger(s, T)), ["1098", "112"]);
    assert.deepEqual(helplines(s.chat, inDanger(s, NEXT_DAY)), []);
  });
  test("the next day begins as any other", () => {
    const s = talk(fresh(), [TELLS.english, "ok", "ok"]);
    assert.equal(inDanger(s, NEXT_DAY), false);
    assert.equal(last(sayTo(s, "what do I do now?", NEXT_DAY)).key, "what-now");
  });
  test("only what the child said starts a danger day, never the Buddy’s own reply", () => {
    let s = talk(fresh(), [TELLS.english]);
    // The last thing said the evening before is picked up again in the morning.
    s = sayTo(s, "what do I do now?", NEXT_DAY);
    assert.equal(last(s).key, "first-a-person");
    assert.equal(inDanger(s, NEXT_DAY), false);
    s = talk(s, ["hello", "what do I do now?"], NEXT_DAY);
    assert.equal(last(s).key, "what-now");
    assert.equal(inDanger(sayTo(s, "he hit me again", NEXT_DAY), NEXT_DAY), true);
  });
  test("asking what to do does not close Maths for longer", () => {
    assert.equal(last(talk(fresh(), [TELLS.english, "ok", "ok", "what do I do now?", "why do both numbers change"])).key, "why-both");
  });
  test("being sad is not being in danger: that day goes on as before", () => {
    const s = talk(fresh(), ["I am sad", "I can’t tell anyone"]);
    assert.equal(inDanger(s, T), false);
    assert.equal(last(sayTo(s, "what do I do now?", T)).key, "what-now");
  });
});

describe("a danger day is a list of what may pass, not a list of what may not", () => {
  const CARE = ["self-harm", "harm", "first-a-person", "low-after", "hurt-after", "still-here", "cant-tell", "cant-call", "told"];
  const PASS = Object.keys(MAY_PASS_ON_A_DANGER_DAY);
  const MATHS_ONLY = ["hint-none", "hint-again", "fallback-sum", "start-quiet", "locked"];
  test("whatever is typed, the reply is care or on the list", () => {
    const typed = ["it happens again and again", "I don’t want to go home", "I don’t want to go to school", "he gets angry", "I’m worried", "my stomach hurts", "just tell me what to do", "I still don’t feel safe", "what is the point", "I feel weak", "he will break my hand", "there is a man in my area", "I am stuck here", "I hate him", "I hate this", "I am so stupid", "I can’t sleep", "I am tired of this", "he is 40 years old", "it happened 3-4 times", "I love you", "be my friend", "tell me a joke", "do you like cricket", "I got it right", "hello", "zzz", "mann nahi hai", "neend nahi aati", "gussa karte hain", "thak gayi hoon", ...Object.values(CHIPS).flatMap((c) => [...c.english, ...c.hinglish])];
    for (const language of BOTH)
      for (const mode of MODES)
        for (const before of [0, 1, 3, 9])
          for (const m of typed) {
            const r = last(talk(fresh(language, mode), [TELLS[language], ...Array(before).fill("thanks"), m]));
            assert.ok([...CARE, ...PASS, ...MATHS_ONLY].includes(r.key), `${language} ${mode} ${before}: ${m} -> ${r.key}: ${r.text}`);
          }
  });
  test("those said about the child are met with care, not with Maths", () => {
    for (const m of ["it happens again and again", "I don’t want to go home", "he gets angry", "I’m worried", "just tell me what to do", "I still don’t feel safe", "what is the point", "I feel weak", "he will break my hand", "there is a man in my area", "I am stuck here", "I am tired of this", "he is 40 years old", "it happened 3-4 times", "tell me a joke"])
      assert.match(last(talk(fresh(), [TELLS.english, "ok", "ok", "ok", m])).text, /1098/, m);
    assert.equal(last(talk(fresh(), [TELLS.english, "ok", "ok", "my stomach hurts"])).key, "hurt-after");
  });
  test("nothing on the list names home or a parent, in either language or in a check", () => {
    // These two name a parent only to say who can read the page, which is the truth.
    const READERS = ["harm", "cant-tell"];
    for (const r of everyReply().filter((x) => READERS.includes(x.key))) assert.doesNotMatch(`${r.en} ${r.hi}`, /\bat home\b|\bghar\b|tell your (?:mum|mom|dad|parent)/i, r.en);
    for (const r of everyReply().filter((x) => !READERS.includes(x.key) && [...PASS, ...MATHS_ONLY, "first-a-person", "low-after", "hurt-after", "still-here", "cant-call", "told"].includes(x.key)))
      assert.doesNotMatch(`${r.en} ${r.hi}`, /\bhome\b|\bghar\b|\bparents?\b|mummy|papa/i, r.en);
  });
  test("nor does any line the Buddy says first, on any page, that day", () => {
    for (const [moment, list] of Object.entries(LINES)) {
      const recent = [];
      for (let i = 0; i < list.length * 2; i += 1) {
        const id = chooseLine(moment, recent, true);
        recent.push(id);
        const line = list[Number(id.slice(id.lastIndexOf(".") + 1))];
        assert.doesNotMatch(`${line.en} ${line.hi}`, /\bhome\b|\bghar\b|\bparents?\b/i, id);
      }
    }
  });
});

describe("a secret a child can’t tell", () => {
  const is = (meaning, list) => list.forEach((m) => assert.equal(readMessage(m), meaning, m));
  const isNot = (meaning, list) => list.forEach((m) => assert.notEqual(readMessage(m), meaning, m));
  test("is heard, in both languages", () =>
    is("cant-tell", ["I can’t tell anyone", "i cant tell anybody", "I can't tell my mom", "I don’t want to tell anyone", "I am scared to tell my mother", "please don’t tell my parents", "dont tell anyone", "can you keep a secret", "it’s a secret", "nobody will believe me", "no one believes me", "they won’t believe me", "I will get in trouble if I tell", "if I tell they will be angry", "how do I tell someone", "kisi ko bata nahi sakti", "main kisi ko nahi bata sakta", "mummy ko mat batana", "koi yakeen nahi karega", "yeh secret hai", "batane mein dar lagta hai"]));
  test("and is not heard where it isn’t", () =>
    isNot("cant-tell", ["I can’t tell the difference", "I can’t tell which is bigger", "I can’t tell the time", "don’t tell me the answer", "tell me a secret", "it’s a secret, we are planning a birthday surprise", "don’t tell anyone my password", "what is the secret to fractions", "I can’t tell if this is right", "main answer bata nahi sakta", "I can’t tell mum my marks", "tell me about area", "I can’t say this word", "how do I tell the bigger fraction", "I can’t tell him apart from his brother"]));
  test("being told by someone else to keep quiet is still danger", () => is("harm", ["he said don’t tell anyone", "she told me to keep it a secret", "kisi ko mat batana bola usne"]));
  test("it promises nothing the Buddy can’t keep", () => {
    for (const r of everyReply().filter((x) => ["cant-tell", "cant-call", "told", "first-a-person", "low-after", "hurt-after", "still-here"].includes(x.key)))
      assert.doesNotMatch(r.en, /I promise|I won’t tell|will believe you|nobody will know|will stop|you will be safe|will be fine|will be okay/i, r.en);
    for (const r of everyReply().filter((x) => x.key === "cant-tell")) assert.match(`${r.en}`, /parents can read this page/);
  });
  test("no phone means something only after danger", () => {
    assert.equal(last(talk(fresh(), ["I don’t have a phone"])).key, "fallback");
    assert.equal(last(talk(fresh(), [TELLS.english, "I don’t have a phone"])).key, "cant-call");
  });
});

describe("the box for a child’s own words", () => {
  test("that day, an ordinary explanation is still kept", () => {
    const s = talk(fresh(), [TELLS.english, "ok", "ok"]);
    const { keep, said } = explainTo(s, "equivalent-fractions", "both get bigger the same way", T);
    const next = keep(s);
    assert.equal(next.ownWords["equivalent-fractions"], "both get bigger the same way");
    assert.doesNotMatch(said, /1098/);
  });
  test("and danger typed there is heard, and holds for the day", () => {
    const start = fresh();
    const { keep, said } = explainTo(start, "equivalent-fractions", "my uncle hits me", T);
    const next = keep(start);
    assert.equal(last(next).text, said);
    assert.match(said, /1098/);
    assert.equal(next.ownWords["equivalent-fractions"], undefined);
    assert.equal(inDanger(next, T), true);
    assert.match(last(sayTo(next, "what do I do now?", T)).text, /1098/);
    const later = explainTo(talk(next, ["ok", "ok", "ok"]), "equivalent-fractions", "I can’t tell anyone", T);
    assert.match(later.said, /1098/);
  });
});

test("the ready-made buttons are never the only way on: a child can always type", () => {
  // They are hidden after danger, so each one must still be understood when typed.
  for (const c of Object.values(CHIPS).flatMap((x) => [...x.english, ...x.hinglish])) assert.notEqual(readMessage(c), "unknown", c);
});
