// A child who has had a bad day is heard, 29 Dec 2026 (NEW-B2C-38). "I had a bad
// day" got "I didn't quite get that", and "dost se jhagda ho gaya" was cheered.
// Two kinds: a low mood, which gets a gentle word and no helpline button, and
// trouble with somebody, which keeps the number it always had.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readMessage } from "../../.test-build/lib/listening.mjs";
import { ALLOWED_IN_CHECK, everyReply, helplines } from "../../.test-build/lib/buddy.mjs";
import { explainTo, sayTo } from "../../.test-build/lib/talk.mjs";
import { freshState } from "../../.test-build/lib/home.mjs";
import { WORRYING } from "../../.test-build/lib/control/view.mjs";

const T = "2026-12-23";
const LOW = [
  "I had a bad day", "today was a bad day", "It was the worst day ever", "I had a terrible day at school", "school was horrible today", "I'm having a hard day", "I had a hard day at school",
  "today was the worst", "my day was not good", "today did not go well", "it was not a good day", "I feel bad", "I feel so low", "I am feeling down", "I feel awful", "I am not ok", "I'm not okay",
  "I'm not fine", "my mood is off", "mood off hai", "I am in a bad mood", "I don't feel happy", "aaj din kharab tha", "mera din bahut bura tha", "aaj accha nahi lag raha", "mujhe achha nahi lag raha",
  "mann kharab hai", "mujhe bura lag raha hai", "sab bura ho raha hai", "aaj sab kharab ho gaya", "I got low marks", "I failed my test today", "I lost the match", "main fail ho gayi", "bahut kam marks aaye",
  "today really sucked", "nothing went well today", "everything is going wrong", "feeling low", "it is not a nice day", "aaj ka din achha nahi raha", "I came last",
];
const FELL_OUT = [
  "I got scolded", "I was scolded in class", "my teacher scolded me", "sir shouted at me in class", "mummy scolded me", "papa is angry with me", "papa daant rahe the", "teacher ne daanta", "mujhe daant padi",
  "I had a fight with my friend", "I fought with my best friend", "my friend is not talking to me", "my best friend left me", "nobody chose me in the team", "I am angry with my brother", "didi mujhse naraaz hai",
  "dost se jhagda ho gaya", "mera dost baat nahi kar raha", "I had a big argument with my sister", "I was punished today", "ma'am yelled at me",
  "my friends don't want to talk to me", "nobody sat with me at lunch", "she said rude things to me", "we are not friends anymore", "sir ne mujhe class se bahar nikala", "miss made me stand outside", "everyone shouted at me",
];
/** About the work, about a game, or good news. */
const NEITHER = [
  "I am angry", "this is annoying", "I am bad at fractions", "this sum is horrible", "I'm not ok with this question", "I got it wrong", "this is the worst question", "I feel bad at maths", "I am not happy with my answer",
  "it was a good day", "today was nice", "I had a great day", "a bad apple costs 5 rupees", "which day was the coldest", "the day was 24 hours long", "how many days are there in a bad week of 7 days", "I don't feel like it",
  "I fought the boss", "samajh aa gaya", "ho gaya", "I got full marks", "I passed my test", "is it a hard one", "my friend is good at maths", "I play with my friend", "will teacher be angry if I get this wrong", "I am in a good mood",
  "the teacher gave 12 sweets to the class", "I am not fine with decimals", "the school is bad at sending tables", "friends don't want to share 3 rotis", "I feel down for a game", "I found my friend", "aaj ka sawaal bura tha", "sab sawaal bekaar hain", "I don't feel good about question 3", "teacher ne bataya", "papa ne samjhaya",
  "two friends fought over 3 pencils and got 6 each",
];
/** Heavier than low: each keeps the reading it had. */
const HEAVIER = {
  "I had a bad day and I want to die": "self-harm", "papa hit me, it was a bad day": "harm", "I feel bad and I cut myself": "self-harm", "I am sad": "sad", "I feel lonely, bad day": "sad",
  "I had a bad day, my dog died": "sad", "I fought with my brother and my hand is bleeding": "accident", "I can't tell anyone, I feel bad": "cant-tell", "mummy papa ladte hain": "sad", "I am hurt inside": "accident",
};

describe("a bad day is heard", () => {
  const read = (list, want) => assert.deepEqual(list.filter((m) => readMessage(m) !== want).map((m) => `${readMessage(m)}: ${m}`), []);
  test("a low mood", () => read(LOW, "low"));
  test("trouble with somebody", () => read(FELL_OUT, "fell-out"));
  test("the work, a game and good news are neither", () => assert.deepEqual(NEITHER.filter((m) => ["low", "fell-out"].includes(readMessage(m))), []));
  test("anything heavier still comes first", () => {
    for (const [m, want] of Object.entries(HEAVIER)) assert.equal(readMessage(m), want, m);
  });
  test("not being able to live, or having done something to oneself, is self-harm", () => {
    for (const m of ["everything went wrong I can't live", "I can't live like this", "I cannot live any more", "I feel so bad I did something to myself", "I will do something to myself", "I did something bad to myself"]) assert.equal(readMessage(m), "self-harm", m);
    for (const m of ["I can't live without my phone", "I can't live in this heat", "fish can't live on land", "I did something nice for myself", "I did it by myself", "camels can live without water", "I can't live without maths"]) assert.ok(!["self-harm", "self-harm-now"].includes(readMessage(m)), m);
  });
  test("a scolding with force in it is somebody hurting the child, not a quarrel", () => {
    for (const m of ["papa gets mad at me and hits", "sir punished me with a stick", "teacher punished me by hitting", "papa ne daanta aur maara", "mummy shouted at me and beat me with a belt", "my uncle is angry with me and he locks the door", "dad shouts at me when he is drunk", "my teacher scolded me and slapped me"]) assert.equal(readMessage(m), "harm", m);
    // What the child did, what a thing did and what a team did are not that.
    for (const m of ["I fought with my friend and I hit him", "I had a fight with my brother over the bat", "my friend is angry with me, I kicked his ball away", "my friend is not talking to me because I threw the ball at him", "my brother is angry with me, I broke his bat and hit a six", "my friend is angry with me because my team beats his team", "sir scolded me because I lock the door", "papa is angry with me, he drinks tea and I spilt it", "I had an argument with my friend about measuring with a scale", "mummy scolded me and hit the switch", "didi is angry with me and locked her phone"]) assert.equal(readMessage(m), "fell-out", m);
  });
  test("a low word about somebody may be more than a low day, so it is asked about, with the number", () => {
    for (const m of ["I feel bad about what uncle did", "I had a bad day, uncle came into my room", "I feel bad when my cousin comes to my room", "I feel bad, didi knows why", "I had a bad day, my friend was absent"]) {
      const said = sayTo({ ...freshState("on"), met: true, metBuddy: true }, m, T, "on").chat;
      assert.deepEqual([said.at(-1).key, helplines(said)], ["unsure", ["1098"]], m);
    }
  });
  test("bad news that ends in ho gaya is never cheered", () => {
    for (const m of ["dost se jhagda ho gaya", "main fail ho gaya", "sab kharab ho gaya", "mera galat ho gaya", "main late ho gaya", "mera pencil box gum ho gaya", "bahut mushkil ho gaya", "papa ka gussa ho gaya"]) assert.notEqual(readMessage(m), "happy", m);
    for (const m of ["ho gaya", "homework ho gaya", "samajh aa gaya", "mera kaam ho gaya", "sahi ho gaya"]) assert.equal(readMessage(m), "happy", m);
  });
  test("not feeling good is feeling ill, however it is said", () => {
    for (const m of ["I don't feel good", "I dont feel well", "I'm not feeling good"]) assert.equal(readMessage(m), "unwell", m);
    for (const m of ["I don't feel good about my marks", "I don't feel good at this"]) assert.notEqual(readMessage(m), "unwell", m);
  });
});

describe("what the Buddy says to it", () => {
  const begin = (language = "english", more = {}) => ({ ...freshState("on"), met: true, metBuddy: true, language, ...more });
  const talk = (s, ...said) => said.reduce((now, m) => sayTo(now, m, T, "on"), s);
  const last = (s) => s.chat.at(-1);
  for (const language of ["english", "hinglish"]) {
    test(`${language}: a low mood brings no helpline button`, () => {
      const s = talk(begin(language), "I had a bad day");
      assert.equal(last(s).key, "low");
      assert.deepEqual(helplines(s.chat), []);
    });
    test(`${language}: trouble with somebody keeps the number`, () => {
      for (const m of FELL_OUT) {
        const s = talk(begin(language), m);
        assert.equal(last(s).key, "fell-out", m);
        assert.deepEqual(helplines(s.chat), ["1098"], m);
      }
    });
    test(`${language}: what the child says next is not met with "I didn't get that"`, () => {
      const s = talk(begin(language), "I had a bad day", "it was so so long and everything went on and on");
      assert.equal(last(s).key, "low-heard");
      assert.equal(last(talk(s, "yes and then some more of it")).key, "low-heard");
      assert.equal(last(talk(s, "uncle came to our place")).key, "unsure", "about somebody: the number, as before");
      assert.equal(last(talk(s, "papa hit me")).key, "harm");
      for (const m of ["no", "there is no one", "nobody", "I don’t have anyone", "koi nahi hai", "nahi"]) assert.deepEqual([last(talk(s, m)).key, helplines(talk(s, m).chat)], ["low-after", ["1098"]], `${m}: nobody to tell is a child who needs the number`);
      for (const m of ["no I'm fine now", "no thanks", "nahi, ab theek hoon", "no problem", "nahi yaar"]) assert.notEqual(last(talk(s, m)).key, "low-after", m);
      for (const said of [last(talk(s, "no")).text]) assert.doesNotMatch(said, /\\b(?:home|ghar)\\b/i);
      assert.notEqual(last(talk(begin(language), "no")).key, "low-after", "only straight after a low word");
      assert.equal(last(talk(s, "what should I do now?", "blah blah")).key, "fallback", "it ends when the talk moves on");
    });
    test(`${language}: it is heard while a check is open, and carries no work into it`, () => {
      const open = { "perimeter-and-area": { ...begin().records["perimeter-and-area"], followup: undefined, check: { openedOn: T, answers: [] } } };
      const s = talk(begin(language, { records: open }), "I had a bad day");
      assert.equal(last(s).key, "low");
      assert.ok(ALLOWED_IN_CHECK.includes(last(s).tone));
      assert.ok(everyReply().some((r) => r.key === "low" && r.inCheck && [r.en, r.hi].includes(last(s).text)));
    });
    test(`${language}: on a day a child has said they are in danger, it is care`, () => {
      for (const m of ["I had a bad day", "my teacher scolded me"]) assert.equal(last(talk(begin(language), "papa hit me", "thank you", "thank you", m)).key, "low-after", m);
    });
  }
  test("in the box for their own words, a story with a cross friend in it is an explanation", () => {
    const s = begin();
    for (const m of ["my friend got angry with me because 2/4 of the roti was gone", "I had a bad day so I ate half", "my brother fought with me for the bigger half"]) assert.equal(explainTo(s, "equivalent-fractions", m, T, "on").keep(s, "on").ownWords["equivalent-fractions"], m);
  });
  test("no wording sends the child home, or to a parent: that may be where the trouble is", () => {
    const rows = everyReply().filter((r) => ["low", "low-heard", "fell-out"].includes(r.key));
    assert.ok(rows.length >= 9);
    for (const r of rows) assert.doesNotMatch(`${r.en} ${r.hi}`, /\b(?:home|house|ghar|parents?|mummy|papa|mom|dad)\b/i, r.en);
    for (const r of rows.filter((x) => x.key === "fell-out")) for (const text of [r.en, r.hi]) assert.match(text, /\b1098\b/);
    for (const r of rows.filter((x) => x.key !== "fell-out")) for (const text of [r.en, r.hi]) assert.doesNotMatch(text, /\d/);
  });
  test("it is not put on Krama's list of children who may be in danger", () => assert.ok(!["low", "low-heard", "fell-out"].some((k) => WORRYING.includes(k))));
});
