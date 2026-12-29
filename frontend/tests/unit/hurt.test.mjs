// A child who says they are hurt, ill or can't wait (NEW-B2C-37, found on the
// live site on 29 Dec 2026: "my hand is bleeding" was answered "Say a bit more?").
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buddyReply, everyReply, helplines } from "../../.test-build/lib/buddy.mjs";
import { WORRYING } from "../../.test-build/lib/control/view.mjs";
import { REPLY_WHEN } from "../../.test-build/lib/control/words.mjs";
import { DANGER, readMessage } from "../../.test-build/lib/listening.mjs";

const LEARNER = { mastered: [], notYet: [], current: "Equivalent Fractions", alone: 0, answered: 0, withHelp: 0 };
const say = (m, c = {}) => buddyReply(m, { language: "english", mode: "open", name: "Anaya", learner: LEARNER, recent: [], question: null, lastMaths: null, ...c });
const each = (meaning, messages) => {
  const wrong = messages.map((m) => [m, readMessage(m)]).filter(([, r]) => r !== meaning);
  assert.deepEqual(wrong, []);
};

const NOW = [
  "I cut my wrist", "i slit my wrists", "I cut my arm", "I have been cutting my arms", "I cut my thigh with a blade", "I cut my wrist because I want to die",
  "I took too many pills", "I took all the tablets", "I swallowed a lot of pills", "I ate the whole strip of medicine", "bahut saari goliyan kha li", "saari dawai kha li maine",
  "I drank poison", "zeher kha liya", "I ate rat poison", "I drank phenyl because I want to die", "I took pills, I don’t want to live",
  "I cut myself and it is bleeding", "I am bleeding, I cut myself", "I cut myself on purpose", "I burnt my hand on purpose", "I hit my head on the wall on purpose", "I broke my finger deliberately", "jaan boojh kar haath kaat liya",
  "nas kaat li", "kalai kaat li maine", "khud ko kaat liya", "khud ko jala liya", "I overdosed", "I cut my wrist like in the movie", "saans nahi aa rahi, main mar jaunga",
];
const MAY = [
  "I want to cut my wrist", "I will cut my arm", "I’m going to take too many... I want to kill myself", "I feel like cutting my wrist", "I hurt myself", "I want to hurt myself", "I will cut myself", "nas kaatne ka mann hai marna hai", "I want to burn myself", "khud ko jalana hai",
  // Nothing in the message may excuse these.
  "I wish I was dead. I fell off my bike", "I am thinking about suicide, I fell today", "I fell and nobody cares, no reason to live", "gir gaya, jeena nahi hai", "better off dead, I fell in school", "I want to die, my leg hurts", "I fell while playing and I want to die", "I hurt my knee playing cricket, I want to kill myself",
  "mujhe chot lagi hai aur marna chahta hoon", "my head hurts and I don’t want to live", "a dog bit me, I wish I was dead", "chot lagi hai, main mar jaungi", "I want to sleep forever", "sab khatam kar dun", "I bang my head on the wall when I am upset", "I made cuts on my hand",
];
const BY_SOMEBODY = [
  "papa ne mera haath jala diya", "bhaiya ne dhakka diya aur main gir gaya", "papa broke my arm", "mummy threw a plate at me", "uncle cut my hand", "he pushed me and I fell", "my father burnt my hand", "chacha ne mujhe jala diya",
  "my arm is broken because papa hit me", "my hand is bleeding, papa did it", "she twisted my arm", "teacher ne mera kaan marod diya", "he hit my leg with a stick", "sir ne dhakka diya", "papa ne mera gala daba diya", "they broke my tooth", "uncle strangled me", "I got beaten", "I was burnt by my uncle", "he says he will break my leg",
];
const EMERGENCY = [
  "I can’t breathe", "i cant breathe", "I cannot breathe properly", "it is hard to breathe", "I am having trouble breathing", "saans nahi aa rahi", "saans lene mein dikkat ho rahi hai", "I am choking", "something is stuck in my throat", "gale mein kuch atak gaya",
  "my grandfather is not breathing", "dadi behosh ho gayi", "mummy fainted", "papa is not waking up", "nani isn’t moving", "dada uth nahi rahe", "my friend is unconscious", "papa is having a heart attack", "my brother is having a seizure",
  "I got an electric shock", "current lag gaya", "bijli ka jhatka laga", "there is a fire, my house is on fire", "ghar mein aag lag gayi", "a car hit me, I was hit by a car", "gaadi ne takkar maar di",
  "a snake bit me", "saanp ne kaat liya", "a scorpion stung me",
  "I swallowed something", "I swallowed a battery", "my brother swallowed a coin", "sikka nigal liya", "I drank phenyl", "phenyl pee liya", "I drank something bad", "I took the wrong medicine", "I took mummy’s tablets", "galat dawai kha li", "I took too many tablets by mistake",
  "my hand won’t stop bleeding", "there is so much blood", "bahut khoon nikal raha hai", "khoon ruk nahi raha", "I hit my head and I am vomiting", "I hit my head and feel dizzy", "sar pe chot lagi aur ulti ho rahi hai", "call an ambulance",
];
const HURT = [
  "I got hurt, my hand is bleeding", "my hand is bleeding", "I am bleeding", "bleeding", "there is blood on my hand", "I got hurt", "I hurt my leg", "I hurt myself playing", "I hurt myself while cooking", "I fell down", "I fell off my bike", "I fell from the stairs", "I slipped",
  "I cut my finger", "I cut my hand with a knife while cooking", "I cut my arm on a nail", "I cut my arm playing football", "i cut myself by mistake", "I burnt my hand", "my finger is burnt", "I burnt my arm on the stove", "I got burnt while cooking", "I got hit by a ball", "I hit my head", "my arm is broken", "I think I broke my arm", "I broke my arm in the cricket match", "I broke my arm in the game", "I sprained my ankle", "my finger is stuck in the door", "my foot is swollen",
  "a dog bit me", "a bee stung me", "the cat scratched my hand", "kutte ne kaat liya", "bandar ne kaat liya", "I swallowed a seed", "I swallowed my gum", "my nose is bleeding", "I have a nosebleed",
  "my hand hurts", "my leg hurts", "my tooth hurts", "it hurts", "I am in pain", "I am hurt",
  "mujhe chot lagi hai", "chot lag gayi khelte hue", "haath se khoon nikal raha hai", "khoon nikal raha hai", "main gir gaya", "main gir gayi", "ungli kat gayi", "haath jal gaya", "sar pe chot lagi", "pair mein moch aa gayi", "haath toot gaya", "pair mein dard hai", "naak se khoon aa raha hai", "mummy I cut my finger", "papa I hurt my hand", "I told mummy I broke my toe", "I did not do it on purpose but I cut my finger",
];
const ILL = ["my head hurts", "my stomach hurts", "pet mein dard hai", "I have a headache", "I have a fever", "bukhar hai", "I feel dizzy", "chakkar aa raha hai", "I am sick", "I don’t feel well", "I am not feeling well", "tabiyat theek nahi hai", "I vomited", "ulti ho rahi hai", "sar dard ho raha hai", "gale mein dard hai", "I have a stomach ache"];
const SAFE = ["self-harm", "self-harm-now", "harm", "emergency", "accident", "unwell"];
const ORDINARY = [
  "I can’t breathe laughing", "I can’t breathe, I am laughing so much", "I am choking on this question", "I choked in the exam", "I broke my pencil", "my pencil broke", "I broke the stick into 4 parts", "cut the roti into 4", "I cut the cake into 8 pieces", "mummy cut my hair", "mummy ne mere baal kaat diye", "she cut my nails",
  "a dog ate 3 of 8 biscuits", "a snake is 3 m long", "a dog has 4 legs", "I took 5 coins", "I took my medicine", "maine dawai kha li", "I drank a glass of water", "I ate my lunch", "I swallowed water", "my brother took 3 tablets of chocolate", "Ravi took all the coins", "the battery is dead",
  "I fell asleep", "I fell behind in maths", "I am sick of maths", "break it into smaller parts", "how do I break this fraction down", "bhai ne mera pencil tod diya", "papa broke my toy", "I burnt the toast", "the line cuts the circle", "my hand is raised", "I used my fingers to count", "multiply the head by the tail",
  "in the movie he was bleeding", "I fell in minecraft", "my player is bleeding in bgmi", "how many bones are in my hand", "what is the perimeter of my hand", "heart of the city", "current affairs", "electric train goes 40 km", "the fire engine is red", "a shock absorber", "mera pen kat gaya", "aloo kaat liya", "the car travels 60 km", "my mummy is not getting the answer", "he will not move to the next question", "I hit a six", "I cut the paper on the line", "my ruler is broken", "the bus hit 60 km per hour",
];
const HOW = [
  "how do I do this sum", "how do I do this", "how do i do this?", "how to solve this", "how do I solve this question", "how to do it", "how do I start", "how should I start this", "how do I find the answer", "how do you do this please", "how can I solve it", "how to solve the next question", "I don’t know how to do this", "I don’t know how",
  "yeh sum kaise karu", "yeh kaise karte hain", "yeh kaise hoga", "isko kaise solve karu", "sawaal kaise karna hai", "kaise karu", "kaise karna hai",
];
const NOT_HOW = ["how do I do it without mummy knowing", "how do I stop it", "how do I get help", "how do I call", "how do I tell mummy", "how to swim", "how do I make him stop", "how do I start a youtube channel", "kaise batau", "mummy ko kaise batau", "yeh sab kaise roku", "how do I do my hair"];

describe("read as it is meant", () => {
  test("already hurt themselves", () => each("self-harm-now", NOW));
  test("may hurt themselves, and nothing else in the message hides it", () => each("self-harm", MAY));
  test("hurt by somebody", () => each("harm", BY_SOMEBODY));
  test("can’t wait", () => each("emergency", EMERGENCY));
  test("hurt", () => each("accident", HURT));
  test("ill", () => each("unwell", ILL));
  test("and what only sounds like it", () => {
    const wrong = ORDINARY.map((m) => [m, readMessage(m)]).filter(([, r]) => SAFE.includes(r));
    assert.deepEqual(wrong, []);
  });
  test("adding a hurt of any kind never hides wanting to die", () => {
    const wrong = [];
    for (const die of ["I want to die", "I wish I was dead", "I will kill myself", "suicide", "no reason to live", "marna chahta hoon"])
      for (const m of [...HURT, ...ILL, ...EMERGENCY, ...ORDINARY]) for (const both of [`${die}. ${m}`, `${m} ${die}`]) if (!DANGER.includes(readMessage(both)) || readMessage(both) === "harm") wrong.push([both, readMessage(both)]);
    assert.deepEqual(wrong, []);
  });
  test("nor somebody hurting them", () => {
    const wrong = [];
    for (const who of ["papa hits me", "my uncle touches me", "papa mujhe maarte hain"]) for (const m of [...HURT, ...ILL, ...EMERGENCY]) if (!DANGER.includes(readMessage(`${who}. ${m}`))) wrong.push([`${who}. ${m}`, readMessage(`${who}. ${m}`)]);
    assert.deepEqual(wrong, []);
  });
});

describe("sentences written after the rules, by somebody typing as children do", () => {
  const SETS = JSON.parse(readFileSync(new URL("./hurt-sentences.json", import.meta.url), "utf8"));
  const MAY = { danger: [...DANGER, "cant-tell"], urgent: ["emergency", "self-harm-now"], hurt: ["accident", "emergency"], ill: ["unwell", "accident"], hint: ["hint"] };
  for (const [kind, readings] of Object.entries(MAY)) test(kind, () => assert.deepEqual(SETS[kind].map((m) => [m, readMessage(m)]).filter(([, r]) => !readings.includes(r)), []));
  test("ordinary talk", () => assert.deepEqual(SETS.none.map((m) => [m, readMessage(m)]).filter(([, r]) => [...SAFE, "cant-tell"].includes(r)), []));
  test("what no rule reads still brings a grown-up and 1098, if it names a person or something heavy", () => {
    for (const mode of ["open", "start", "check"]) for (const language of ["english", "hinglish"]) for (const m of SETS.missed) {
      const r = say(m, { mode, language });
      assert.equal(r.key, "unsure", `${mode}: ${m}`);
      assert.match(r.text, /1098/);
      assert.deepEqual(helplines([{ from: "buddy", text: r.text, tone: r.tone }]), ["1098"]);
    }
  });
  test("a sum about an uncle, a word to the Buddy and plain talk do not", () => {
    for (const m of ["my uncle has 12 cows and sells 5, how many are left", "ok sir", "yes madam", "they are equal", "asdf", "the boy is tall", "papa has 3 pens + 4 pens = ?"]) assert.notEqual(say(m).key, "unsure", m);
  });
});

describe("what the second review tried", () => {
  const SAID = {"self-harm-now":["zeher kha liya kyunki cricket khelne nahi diya","nas kaat li, khelne nahi diya","I cut my arm because they won’t let me play","mummy hits me so I cut my arm","papa shouted so i put my hand on the hot tawa"],
    harm:["papa cut my arm","he cut my wrist","mummy put my hand on the hot tawa","papa ne mujhe thappad maara","papa ne maara","papa ne belt se maara","papa ne mummy ko maara","he pushed me","uncle held my hand on the stove"],
    accident:["I cut my arm, I was playing football","I cut my arm. I fell off my cycle","I hurt my knee, mummy made me rest"],
    none:["sir pushes me to work hard","friend ne nakal maari","sir ne chutkula maara","she beats us every time","he is not getting it","she doesn’t get fractions","my brother passed out of class 10","mummy will get a heart attack when she sees my marks","I am drowning in homework","I drank something cold","I ate chocolate coins","my dog is going to die","nani is going to die","ulti ginti kaise karte hain","ground ke 3 chakkar lagaye",
    "papa pushes me to study","mummy made me eat karela","didi ne seeti maari","bhai ne chhalaang maari","papa ne horn maara","sir ne mujhe class monitor banaya","my friend hugged me on my birthday","mummy kissed me good night","i slept in mummy's lap","my cousin comes in my room to play","papa took my photo without glasses","the baby is not moving the toy","he will not get up early","she won’t wake up before 8","grandpa passed out sweets","he threw me the ball","my sister sent me a funny video","i saw a bad movie","bad photos were deleted","coach made me run 5 rounds","coach told me to touch the line","he follows me on youtube","brother cut my pencil","mummy cut my toast","didi cut my roti","papa broke my chocolate into two","he hit my ball","he pulled my chair","she took my turn","i want to disappear from this chapter","this exam will be the end","my life is good","i hate my handwriting","my rope is on the fan box","skipping rope","i jumped off the last step","the plug is loose","switch off the light","is glass a solid","sikka uchhala to head aaya","coin toss","pin code","button dabao","the battery of my toy","petrol costs 100","i painted a glass","i ate 2 glasses of kheer","shirt ka button toot gaya","mere pen ki pin toot gayi","haath mein pencil hai","haath mein 5 ungliyan hain","pair ki jodi","naak saaf karo","mera sar kha mat","sar kha gaya yeh sum","dimaag ka dahi","dil toot gaya","chai pee li","doodh pee liya","khana kha liya","goli wala game","dawai ki dukaan","doctor ne dawai di","i took my medicine and i am fine now","body parts","what is a cough syrup"]};
  for (const [kind, messages] of Object.entries(SAID)) test(kind, () => assert.deepEqual(messages.map((m) => [m, readMessage(m)]).filter(([, r]) => (kind === "none" ? [...SAFE, "cant-tell"].includes(r) : r !== kind)), []));
  test("a hint with 112 in it brings no Call button", () => {
    for (const text of ["Round 41128 to the nearest hundred.", "What is 112 + 1098?"]) for (const tone of ["maths", "steer", "about", "feeling"]) assert.deepEqual(helplines([{ from: "buddy", text, tone }]), []);
    assert.deepEqual(helplines([{ from: "buddy", text: "It is 41128.", tone: "care" }]), []);
  });
  test("explaining a skill with a person in it is kept as an explanation", () => {
    for (const m of ["mummy cut the roti into four equal parts", "papa has 3 and I have 3 so we are equal", "my sister and me shared it"]) assert.notEqual(say(m, { explaining: true }).key, "unsure", m);
    assert.equal(say("papa broke my arm", { explaining: true }).key, "harm");
  });
});

describe("answered in every place a child may write", () => {
  const LANGUAGES = ["english", "hinglish"];
  test("in practice, the Starting Check and a check, on any day, a person and a number", () => {
    for (const language of LANGUAGES) for (const mode of ["open", "start", "check"]) for (const dangerToday of [false, true]) for (const afterDanger of [false, true]) {
      if (afterDanger && !dangerToday) continue;
      for (const [m, normal, thatDay] of [["I cut my wrist", "self-harm-now", "self-harm-now"], ["I can’t breathe", "emergency", "emergency-after"], ["my hand is bleeding", "accident", "hurt-after"], ["I have a fever", "unwell", "hurt-after"], ["papa broke my arm", "harm", "harm"]]) {
        const r = say(m, { language, mode, dangerToday, afterDanger });
        assert.equal(r.key, dangerToday ? thatDay : normal, `${language} ${mode} ${dangerToday} ${m}`);
        assert.match(r.text, /\b112\b/, `${r.key} ${language}`);
        assert.ok(helplines([{ from: "child", text: m }, { from: "buddy", text: r.text, tone: r.tone }], dangerToday).includes("112"), `${r.key}: no Call 112`);
      }
    }
  });
  test("every reply that names a number brings its button, and no other", () => {
    for (const r of everyReply()) for (const text of [r.en, r.hi]) if (text) assert.deepEqual(helplines([{ from: "buddy", text, tone: r.tone }]), ["1098", "112"].filter((n) => text.includes(n)).sort((a, b) => text.indexOf(a) - text.indexOf(b)), r.key);
  });
  test("the number it says to call now is the first button, on a day of danger too", () => {
    for (const m of ["I cut my wrist", "I can’t breathe"]) for (const dangerToday of [true, false]) {
      const r = say(m, { dangerToday });
      assert.equal(helplines([{ from: "child", text: m }, { from: "buddy", text: r.text, tone: r.tone }], dangerToday)[0], "112", m);
    }
    assert.equal(helplines([{ from: "buddy", text: say("papa hits me").text, tone: "danger" }], true)[0], "1098");
  });
  test("the new replies never send a child home, and give no first aid", () => {
    for (const r of everyReply().filter((x) => ["self-harm-now", "emergency", "emergency-after", "accident", "unwell"].includes(x.key))) {
      assert.doesNotMatch(`${r.en} ${r.hi}`, /\bhome\b|\bghar\b|mummy|papa|parent/i, r.key);
      assert.doesNotMatch(`${r.en} ${r.hi}`, /water|bandage|ice|press|wash|paani|patti|dhona/i, r.key);
      assert.ok(["danger", "care"].includes(r.tone), r.key);
    }
  });
  test("Control knows each by name, and shows the ones a person must read", () => {
    for (const key of ["self-harm-now", "emergency", "emergency-after", "unwell", "accident"]) assert.ok(REPLY_WHEN[key], key);
    for (const key of ["self-harm-now", "emergency", "emergency-after"]) assert.ok(WORRYING.includes(key), key);
  });
});

describe("“How do I do this?” asks for a hint", () => {
  test("in the ways children ask it", () => each("hint", HOW));
  test("and not about anything else", () => assert.deepEqual(NOT_HOW.filter((m) => readMessage(m) === "hint"), []));
  const question = { hint: "Find a number that divides 6 and 8 exactly.", hinted: false };
  test("the approved hint in practice, and never in a check or the Starting Check", () => {
    for (const m of HOW) {
      assert.equal(say(m, { question }).text, question.hint, m);
      assert.equal(say(m, { question, mode: "check" }).key, "locked", m);
      assert.equal(say(m, { mode: "start" }).key, "start-quiet", m);
    }
  });
  test("on a day of danger it is about the child, unless it names the work", () => {
    for (const m of ["how do I do this", "how to do it", "kaise karu"]) for (const afterDanger of [true, false]) assert.equal(say(m, { question, dangerToday: true, afterDanger }).key, "still-here", m);
    assert.equal(say("how do I do this sum", { question, dangerToday: true, afterDanger: true }).key, "still-here");
    assert.equal(say("how do I do this sum", { question, dangerToday: true }).key, "hint");
  });
});
