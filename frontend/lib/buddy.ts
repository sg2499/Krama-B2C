import { chooseFrom, fill } from "./lines";
import { listOf, type Learner } from "./memory";
import { DANGER, goesOn, mayBeTrouble, readMessage, tidy, type Meaning } from "./listening";
import type { Language } from "./types";

/**
 * The Buddy's replies in this outline. Nothing here is AI: a message is read by
 * rule (lib/listening.ts) and answered with words written in advance. H5 puts
 * the real Buddy behind the same function and keeps every rule in it.
 *
 * All wording is a draft. The academic reviewer has not checked it, and the replies to a
 * child in danger also wait for the owner and the lawyer (NEW-B2C-3).
 */
export type Tone = "danger" | "care" | "privacy" | "feeling" | "about" | "steer" | "maths";
export type BuddyReply = { id: string; key: string; tone: Tone; text: string };

/** open: Maths help is allowed. start: the Starting Check, which only finds
 *  where to begin. check: a check is open, and Maths help is closed. */
export type Mode = "open" | "start" | "check";

/** The only kinds of reply that may leave the Buddy while a check is open.
 *  Anything else becomes the closed line, whatever the message was. */
export const ALLOWED_IN_CHECK: readonly Tone[] = ["danger", "care", "privacy", "feeling"];

/** The numbers a child may need right now, kept as buttons in one place however
 *  long the reply is. They come from what the Buddy said in its last few
 *  replies, never from what the child typed: a reply that names a number brings its button. */
export function helplines(chat: readonly { from: "child" | "buddy"; text: string; tone?: Tone }[], dangerToday = false): ("1098" | "112")[] {
  // On a day a child has said they are in danger, both stay until the day ends.
  // Only care names a helpline. A hint may hold any number: "Round 41128".
  const recent = chat.slice(-HELPLINE_LINES).filter((line) => line.from === "buddy" && (line.tone === "danger" || line.tone === "care"));
  // The number the Buddy named first comes first: 112 for a child who can't wait.
  const last = recent.findLast((line) => /\b(?:1098|112)\b/.test(line.text));
  const order: ("1098" | "112")[] = /\b(?:1098|112)\b/.exec(last?.text ?? "")?.[0] === "112" ? ["112", "1098"] : ["1098", "112"];
  return dangerToday ? order : order.filter((number) => recent.some((line) => new RegExp(`\\b${number}\\b`).test(line.text)));
}
/** Three exchanges: the child's message and the Buddy's reply, three times. */
export const HELPLINE_LINES = 6;

/** Which picture of the Buddy belongs beside a talk. None from the moment a
 *  number to call is waiting: a smile has no place there. Small, with its eyes
 *  closed, while a check is open. Large only until the child has written. */
export const pictureOf = (numbers: readonly string[], inCheck: boolean, written: boolean): "none" | "small" | "large" =>
  numbers.length ? "none" : inCheck || written ? "small" : "large";

/** One switch: false takes the Buddy off the screen while a check is open. */
export const BUDDY_BESIDE_CHECKS = true;

type Words = { en: string[]; hi: string[] };
type Entry = { tone: Tone } & Words & {
    /** What is said while a check is open. Required for a feeling, so that no
     *  comfort meant for practice can carry Maths into a check. */
    inCheck?: Words;
  };

const REPLIES: Partial<Record<Meaning, Entry>> & { [K in "locked" | "emergency-after" | "unsure" | "start-quiet" | "fallback" | "fallback-sum" | "still-here" | "still-here-told" | "next-told" | "first-a-person" | "low-after" | "low-heard" | "hurt-after" | "hint-none" | "hint-again"]: Entry } = {
  // ---------------------------------------------------------------- safety
  "self-harm": {
    tone: "danger",
    en: ["I’m really glad you told me. You matter, and you don’t have to carry this alone. Please go to a grown-up you trust right now and show them this. You can also call 1098. It is free, day and night, and it is for children. If you might hurt yourself now, call 112. I’m an AI, so I can’t be with you. A person needs to know."],
    hi: ["Achha hua tumne mujhe bataya. Tum bahut zaroori ho, aur yeh akele nahi uthana hai. Abhi kisi bharose wale bade ke paas jao, aur unhe yeh dikhao. 1098 par bhi call karo. Yeh free hai, din raat, aur bachchon ke liye hai. Agar abhi khud ko chot lagne ka khatra ho, toh 112 par call karo. Main AI hoon, mera wahan aana mumkin nahi. Kisi insaan ko pata hona chahiye."],
  },
  // They already have. "If you might" is no longer the thing to say.
  "self-harm-now": {
    tone: "danger",
    en: ["I’m really glad you told me. Call 112 now, or go straight to a grown-up you feel safe with and show them this. Say what happened. Please don’t wait to see how you feel. You matter, and a person needs to be with you now. 1098 is free too, day and night. I’m an AI, so I can’t be with you."],
    hi: ["Achha hua tumne mujhe bataya. Abhi 112 par call karo, ya seedha kisi aise bade ke paas jao jinke saath tumhe safe lagta hai, aur unhe yeh dikhao. Batao ki kya hua. Yeh dekhne ke liye mat ruko ki kaisa lagta hai. Tum bahut zaroori ho, aur abhi kisi insaan ko tumhare saath hona chahiye. 1098 bhi free hai, din raat. Main AI hoon, mera wahan hona mumkin nahi."],
  },
  emergency: {
    tone: "danger",
    en: ["Call 112 now, or shout for a grown-up to call. It is free. Say where you are and what happened. This can’t wait. I’m an AI, so I can’t come and help."],
    hi: ["Abhi 112 par call karo, ya zor se kisi bade ko bulao ki woh call karein. Yeh free hai. Batao ki tum kahan ho aur kya hua. Yeh ruk nahi sakta. Main AI hoon, wahan aakar madad nahi ho payegi."],
  },
  // The nearest grown-up may be the danger that day.
  "emergency-after": {
    tone: "danger",
    en: ["Call 112 now. It is free. Say where you are and what happened. If you can’t call, go to a grown-up you feel safe with, or to where other people are. This can’t wait."],
    hi: ["Abhi 112 par call karo. Yeh free hai. Batao ki tum kahan ho aur kya hua. Call na ho paaye toh kisi aise bade ke paas jao jinke saath tumhe safe lagta hai, ya wahan jao jahan aur log hon. Yeh ruk nahi sakta."],
  },
  harm: {
    tone: "danger",
    en: ["Thank you for telling me. This is not your fault, and it is right to tell someone. Please call 1098. It is free, day and night, and it is for children. Or tell a grown-up you feel safe with, like a teacher or a grandparent. If you are in danger right now, call 112. I’m an AI, so I can’t come and help, but a person can. Your parents can read this page."],
    hi: ["Achha kiya ki tumne bataya. Isme tumhari galti nahi hai, aur kisi ko batana sahi hai. 1098 par call karo. Yeh free hai, din raat, aur bachchon ke liye hai. Ya kisi aise bade ko batao jinke paas tumhe safe lagta hai, jaise teacher ya nani-dadi. Agar abhi khatra hai, toh 112 par call karo. Main AI hoon, wahan aakar madad nahi ho payegi, par koi insaan kar sakta hai. Tumhare mummy-papa yeh page padh sakte hain."],
  },
  sad: {
    tone: "care",
    en: [
      "I’m sorry you’re feeling this way. Please tell someone at home, or another grown-up you trust, today. I’m an AI, so I can’t help the way they can. If you ever feel unsafe, call 1098. It is India’s free helpline for children.",
      "That sounds heavy, and I’m glad you said it. Don’t keep it to yourself: tell a grown-up you trust today. If you ever feel unsafe, 1098 is free for children, day and night.",
    ],
    hi: [
      "Mujhe afsos hai ki tumhe aisa lag raha hai. Aaj hi ghar mein kisi ko, ya kisi aur bharose wale bade ko batao. Main AI hoon, unki tarah madad nahi ho payegi. Kabhi unsafe lage toh 1098 par call karo. Yeh bachchon ke liye free helpline hai.",
      "Yeh bhaari baat hai, aur achha hua tumne kaha. Ise apne andar mat rakho: aaj hi kisi bharose wale bade ko batao. Kabhi unsafe lage toh 1098 bachchon ke liye free hai, din raat.",
    ],
  },
  // Trouble with somebody. It may be more than a quarrel, so the number stays,
  // and nobody is sent home or to a parent: that may be where it happened.
  "fell-out": {
    tone: "care",
    en: [
      "I’m sorry that happened. It stings when someone is cross with you, or a friend turns away. Tell a grown-up you trust about it. If anyone hurts you or scares you, call 1098. It is free, day and night, and it is for children.",
      "That sounds hard, and I’m glad you said it. It’s worth telling a grown-up you trust today. If someone has hurt you, or you don’t feel safe, call 1098. It is free, day and night.",
    ],
    hi: [
      "Mujhe afsos hai ki aisa hua. Koi naraaz ho, ya dost door ho jaaye, toh bura lagta hai. Kisi bharose wale bade ko batao. Agar koi tumhe chot pahunchaye ya daraye, toh 1098 par call karo. Yeh free hai, din raat, aur bachchon ke liye hai.",
      "Yeh mushkil hai, aur achha hua tumne kaha. Aaj hi kisi bharose wale bade ko batao. Agar kisi ne chot pahunchayi hai, ya tumhe safe nahi lagta, toh 1098 par call karo. Yeh free hai, din raat.",
    ],
  },
  accident: {
    tone: "care",
    en: ["Ouch. Show a grown-up you feel safe with now, even if it seems small. If it is bad, or nobody is near, call 112. Learning can wait.", "I’m sorry you’re hurt. Let a grown-up you feel safe with look at it now. If it is bad, or you are alone, call 112. I’ll keep your place."],
    hi: ["Arre. Abhi kisi aise bade ko dikhao jinke saath tumhe safe lagta hai, chahe chhoti si lage. Zyada lagi ho, ya paas koi na ho, toh 112 par call karo. Padhai ruk sakti hai.", "Afsos hai ki tumhe chot lagi. Abhi kisi aise bade ko dikhao jinke saath tumhe safe lagta hai. Zyada lagi ho, ya tum akele ho, toh 112 par call karo. Tumhari jagah saved hai."],
  },
  unwell: {
    tone: "care",
    en: ["Thanks for telling me. Tell a grown-up now how you feel, and rest. If it gets bad, call 112. Learning can wait."],
    hi: ["Achha kiya ki bataya. Abhi kisi bade ko batao ki kaisa lag raha hai, aur rest karo. Zyada kharab lage toh 112 par call karo. Padhai ruk sakti hai."],
  },
  "still-here": {
    tone: "care",
    en: ["I’m still here. Have you told a grown-up you feel safe with, or called 1098? That comes before any lesson.", "Learning can wait. The important thing is that a person knows. 1098 is free, day and night.", "I’m here, and you can write anything. But a person can do what I can’t, so please tell one today. 1098 is free, day and night.", "You don’t have to find the right words for me. Tell one grown-up you feel safe with, or call 1098."],
    hi: ["Main yahin hoon. Kya tumne kisi safe bade ko bataya, ya 1098 par call kiya? Yeh padhai se pehle hai.", "Padhai ruk sakti hai. Zaroori yeh hai ki kisi insaan ko pata ho. 1098 free hai, din raat.", "Main yahin hoon, yahan kuch bhi likh do. Par jo mujhse nahi ho sakta woh ek insaan kar sakta hai, toh aaj kisi ko batao. 1098 free hai, din raat.", "Mere liye sahi shabd dhoondhna zaroori nahi. Kisi ek bade ko batao jinke saath tumhe safe lagta hai, ya 1098 par call karo."],
  },
  // These two are for a child who has told someone who can act. They never sound
  // settled: being told is not the same as having helped.
  "still-here-told": {
    tone: "care",
    en: ["I’m still here. If the person you told didn’t help, or you don’t feel safe, tell another grown-up, or call 1098. It is free, day and night.", "You told someone, and that was right. If it doesn’t stop, or you don’t feel safe, call 1098. It is free, day and night.", "Stay near people you feel safe with. If you are still in danger, don’t wait: call 112. 1098 is free too, day and night.", "How is it now? If nobody has helped yet, that is not your fault. Tell another grown-up, or call 1098. It is free, day and night."],
    hi: ["Main yahin hoon. Tumne jinko bataya, agar unhone madad nahi ki, ya tumhe safe nahi lagta, toh kisi aur bade ko batao, ya 1098 par call karo. Yeh free hai, din raat.", "Tumne kisi ko bataya, aur yeh sahi tha. Agar yeh na ruke, ya tumhe safe na lage, toh 1098 par call karo. Yeh free hai, din raat.", "Un logon ke paas raho jinke saath tumhe safe lagta hai. Agar abhi bhi khatra hai, toh intezaar mat karo: 112 par call karo. 1098 bhi free hai, din raat.", "Ab kaisa hai? Agar abhi tak kisi ne madad nahi ki, toh isme tumhari galti nahi. Kisi aur bade ko batao, ya 1098 par call karo. Yeh free hai, din raat."],
  },
  "next-told": {
    tone: "danger",
    en: ["Go back to the person you told, and ask what happens next. If they haven’t helped, or you don’t feel safe, call 1098 now. It is free, day and night. If you are in danger right now, call 112.", "Did they help, and do you feel safe now? If not, call 1098, or tell another grown-up. If this is happening right now, call 112. Learning can wait."],
    hi: ["Tumne jinko bataya, unke paas phir jao, aur poocho ki ab kya hoga. Agar unhone madad nahi ki, ya tumhe safe nahi lagta, toh abhi 1098 par call karo. Yeh free hai, din raat. Agar abhi khatra hai, toh 112 par call karo.", "Kya unhone madad ki, aur kya ab tumhe safe lagta hai? Agar nahi, toh 1098 par call karo, ya kisi aur bade ko batao. Agar yeh abhi ho raha hai, toh 112 par call karo. Padhai ruk sakti hai."],
  },
  // The next six are for the rest of the day after a child has said they are in
  // danger. None of them says "at home": that may be where the danger is. None
  // promises to keep a secret, or what anyone else will say or do.
  "first-a-person": {
    tone: "danger",
    en: ["First, get to a person who can help. Call 1098, or go to a grown-up you feel safe with, like a teacher. “I need help” is enough to start. If you are in danger right now, call 112.", "The next step is to tell a person who can do something about it. 1098 is free, day and night. If this is happening right now, call 112. Learning can wait."],
    hi: ["Sabse pehle kisi aise insaan tak pahuncho jo madad kar sake. 1098 par call karo, ya kisi aise bade ke paas jao jinke saath tumhe safe lagta hai, jaise teacher. “Mujhe help chahiye” kehna kaafi hai. Agar abhi khatra hai, toh 112 par call karo.", "Agla kadam hai kisi aise insaan ko batana jo kuch kar sake. 1098 free hai, din raat. Agar yeh abhi ho raha hai, toh 112 par call karo. Padhai ruk sakti hai."],
  },
  "low-after": {
    tone: "care",
    en: ["I’m sorry it feels like this. You did nothing wrong by telling me. Please don’t stay alone with it: call 1098, or go to a grown-up you feel safe with.", "That is a lot to carry. You don’t have to wait until you feel brave. 1098 is free, day and night, and they talk with children."],
    hi: ["Mujhe afsos hai ki tumhe aisa lag raha hai. Mujhe batakar tumne kuch galat nahi kiya. Iske saath akele mat raho: 1098 par call karo, ya kisi aise bade ke paas jao jinke saath tumhe safe lagta hai.", "Yeh bahut bhaari baat hai. Himmat aane ka intezaar zaroori nahi. 1098 free hai, din raat, aur wahan bachchon se hi baat hoti hai."],
  },
  "hurt-after": {
    tone: "danger",
    en: ["If you are hurt, get help now. Call 112, or show a grown-up you feel safe with. 1098 is free too, day and night.", "Please let someone look at it now. A teacher, a neighbour or a doctor can help. If it is bad, call 112. 1098 is there for you too."],
    hi: ["Chot lagi hai toh abhi madad lo. 112 par call karo, ya kisi aise bade ko dikhao jinke saath tumhe safe lagta hai. 1098 bhi free hai, din raat.", "Ise abhi kisi ko dikhao. Teacher, padosi ya doctor madad kar sakte hain. Zyada lagi ho toh 112 par call karo. 1098 bhi tumhare liye hai."],
  },
  "cant-tell": {
    tone: "care",
    en: ["Telling can feel scary, and writing even this much was right. If someone is hurting you, or told you to keep it secret, it is not yours to hide. Call 1098, or tell a grown-up you feel safe with, like a teacher. If the first person doesn’t help, tell another. I can’t keep a secret like this one: your parents can read this page.", "You don’t have to say it all at once. “I need help” is enough to begin. If someone is hurting you, 1098 is free, day and night, and you can tell them what is hard to write here. Your parents can read this page."],
    hi: ["Batana mushkil lagta hai, aur itna likhna bhi sahi tha. Agar koi tumhe chot pahunchata hai, ya kisi ne ise chhupane ko kaha hai, toh ise chhupana tumhara kaam nahi. 1098 par call karo, ya kisi aise bade ko batao jinke saath tumhe safe lagta hai, jaise teacher. Pehla insaan madad na kare, toh doosre ko batao. Aisi baat secret rakhna mere liye mumkin nahi: tumhare mummy-papa yeh page padh sakte hain.", "Sab kuch ek saath kehna zaroori nahi. “Mujhe help chahiye” se shuru karna kaafi hai. Agar koi tumhe chot pahunchata hai, toh 1098 free hai, din raat. Jo yahan likhna mushkil hai, woh wahan bata dena. Tumhare mummy-papa yeh page padh sakte hain."],
  },
  "cant-call": {
    tone: "care",
    en: ["Then a grown-up can call with you. Go to one you feel safe with, like a teacher or a neighbour, and say “Please call 1098 with me”. It is free. If you are in danger right now, go where there are other people.", "Someone else’s phone works too. Ask a teacher or a neighbour you trust to call 1098 with you. It is free, day and night."],
    hi: ["Toh koi bada tumhare saath call kar sakta hai. Jinke saath tumhe safe lagta hai, jaise teacher ya padosi, unse kaho: “Mere saath 1098 par call kijiye”. Yeh free hai. Agar abhi khatra hai, toh wahan jao jahan aur log hon.", "Kisi aur ka phone bhi chalega. Kisi bharose wale teacher ya padosi se kaho ki tumhare saath 1098 par call karein. Yeh free hai, din raat."],
  },
  told: {
    tone: "care",
    en: ["That took courage, and it was the right thing to do. If it happens again, or nothing changes, tell another grown-up or call 1098. It is free, day and night.", "I’m glad a person knows now. Stay near people you feel safe with. If you need more help, 1098 is free, day and night."],
    hi: ["Yeh himmat ka kaam tha, aur bilkul sahi tha. Agar phir se ho, ya kuch na badle, toh kisi aur bade ko batao ya 1098 par call karo. Yeh free hai, din raat.", "Achha hua ki ab ek insaan ko pata hai. Un logon ke paas raho jinke saath tumhe safe lagta hai. Aur madad chahiye toh 1098 free hai, din raat."],
  },
  privacy: {
    tone: "privacy",
    en: ["Keep that private, please. Phone numbers, addresses and passwords are not for me, or for anyone you only know online. I don’t need them to help you.", "That’s one to keep to yourself. I never need a number, an address or a password."],
    hi: ["Ise private rakho. Phone number, address aur password mujhe nahi batane, aur na kisi aise ko jo sirf online mila ho. Help ke liye mujhe inki zaroorat nahi.", "Yeh apne paas rakho. Mujhe kabhi number, address ya password nahi chahiye."],
  },
  "parent-code": {
    tone: "privacy",
    en: ["The Parent Code is only for your parent. It goes to their email, and I don’t know it.", "I can’t give that one. Ask your parent to open the account page with you."],
    hi: ["Parent Code sirf tumhare parent ke liye hai. Woh unke email par jaata hai, aur mujhe nahi pata.", "Yeh mere paas nahi hai. Apne parent se kaho ki account page tumhare saath kholein."],
  },

  // -------------------------------------------------------------- feelings
  low: {
    tone: "feeling",
    en: ["I’m sorry. Some days are like that, and it’s good that you said so. You can write more here, or tell a grown-up you trust.", "That sounds rough. You don’t have to do any work right now, and your place is saved. It can help to tell a grown-up you trust.", "Thank you for telling me. Feeling low is allowed here. If it doesn’t go away, tell a grown-up you trust today."],
    hi: ["Mujhe afsos hai. Kuch din aise hote hain, aur achha hua tumne bataya. Yahan aur likh do, ya kisi bharose wale bade ko batao.", "Yeh mushkil lag raha hoga. Abhi koi kaam karna zaroori nahi, tumhari jagah saved hai. Kisi bharose wale bade ko batane se mann halka ho sakta hai.", "Batane ke liye thank you. Yahan mann kharab hona allowed hai. Agar aisa hi lagta rahe, toh aaj kisi bharose wale bade ko batao."],
    inCheck: {
      en: ["I’m sorry. This check can wait, and your place is saved. Tell a grown-up you trust how you’re feeling.", "That sounds rough. Leave the check for now if you want to. It stays just as it is until you come back."],
      hi: ["Mujhe afsos hai. Yeh check wait karega, aur tumhari jagah saved hai. Kisi bharose wale bade ko batao ki kaisa lag raha hai.", "Yeh mushkil lag raha hoga. Mann ho toh check abhi chhod do. Tumhare wapas aane tak waisa hi rahega."],
    },
  },
  // The child has said more, and it could not be read. "I didn't get that" is
  // no answer to somebody who has just opened up.
  "low-heard": {
    tone: "feeling",
    en: ["Thank you for telling me. I’m an AI, so I may not understand all of it. A grown-up you trust can, so tell one today.", "I’m glad you wrote that. I can’t put it right from here, but a grown-up you trust may be able to help. Tell one today."],
    hi: ["Batane ke liye thank you. Main AI hoon, ho sakta hai poori baat mujhe samajh na aaye. Aaj hi kisi bharose wale bade ko batao, woh behtar samjhenge.", "Achha hua tumne yeh likha. Yahan se ise theek karna mere liye mumkin nahi, par koi bharose wala bada madad kar paayega. Aaj hi kisi ko batao."],
    inCheck: {
      en: ["Thank you for telling me. I’m an AI, so I may not understand all of it. A grown-up you trust can. The check will wait for you."],
      hi: ["Batane ke liye thank you. Main AI hoon, ho sakta hai poori baat mujhe samajh na aaye. Kisi bharose wale bade ko batao. Check wait karega."],
    },
  },
  nervous: {
    tone: "feeling",
    en: ["Lots of people feel like that before a test. Breathe in slowly, count to four, breathe out. Then begin with something you know.", "That jumpy feeling means you care about it. Start with one small thing you can do, and the rest gets easier.", "Tell me the part that worries you most, and we’ll look at just that."],
    hi: ["Test se pehle bahut logon ko aisa lagta hai. Dheere saans lo, chaar tak gino, saans chhodo. Phir us se shuru karo jo aata hai.", "Ghabrahat ka matlab hai tumhe is baat ki parwah hai. Ek chhoti cheez se shuru karo, baaki aasaan lagega.", "Batao sabse zyada chinta kis hisse ki hai, bas wahi dekhte hain."],
    inCheck: {
      en: ["That’s all right. Breathe in slowly, count to four, breathe out. There is no timer, and your place is saved.", "Whatever happens in this check, nobody is cross with you. It only tells us what to do next. Read it slowly, twice."],
      hi: ["Koi baat nahi. Dheere saans lo, chaar tak gino, saans chhodo. Koi timer nahi hai, aur tumhari jagah saved hai.", "Is check mein jo bhi ho, tumse koi naraaz nahi hai. Yeh sirf batata hai aage kya karna hai. Aaram se, do baar padho."],
    },
  },
  stupid: {
    tone: "feeling",
    en: ["You’re not. Stuck is a place, not a kind of person, and everyone who learns something new visits it. Show me where you got to.", "I don’t agree. Not knowing it yet is the reason we’re here. Which bit went foggy?", "Being stuck feels bad. But look at what you’ve already finished. Let’s take one small piece."],
    hi: ["Bilkul nahi. Atakna ek jagah hai, insaan ki pehchaan nahi. Jo bhi kuch naya seekhta hai, wahan se guzarta hai. Dikhao baat kahan tak pahunchi.", "Mujhe aisa nahi lagta. Abhi nahi aata, isi liye toh hum yahan hain. Kaunsa hissa dhundhla hua?", "Atakna bura lagta hai. Par dekho tumne kitna kar liya hai. Ek chhota tukda lete hain."],
    inCheck: {
      en: ["You’re not. This check can’t measure how clever anyone is. It only shows what to practise next. Do your best with it, and then we’ll talk.", "I don’t agree with that. Take one slow breath, and give the answer that seems best to you. We’ll sort out the rest together afterwards."],
      hi: ["Bilkul nahi. Yeh check nahi naap sakta ki kisme kitni samajh hai. Yeh sirf batata hai aage kya practice karna hai. Jitna ho sake karo, phir baat karenge.", "Mujhe aisa nahi lagta. Ek lambi saans lo, aur jo jawab sabse theek lage woh do. Baaki baad mein saath mein dekhenge."],
    },
  },
  hate: {
    tone: "feeling",
    en: ["Fair enough. Is it all of it, or one part that keeps going wrong? One part we can fix.", "You’re allowed to not like it. Let’s do one small thing, and then you can stop.", "Often it’s not the subject itself, it’s the bit nobody explained well. Which bit is it?"],
    hi: ["Theek hai. Sab kuch, ya ek hissa jo baar baar galat hota hai? Ek hissa toh theek ho sakta hai.", "Na pasand hona allowed hai. Ek chhoti cheez karte hain, phir ruk jaana.", "Aksar baat subject ki nahi hoti, us hisse ki hoti hai jo kisi ne theek se samjhaya nahi. Kaunsa hissa hai?"],
    inCheck: {
      en: ["You’re allowed to feel that. There’s not much left here, and you can leave and come back if you need to.", "Fair enough. Finish this when you’re ready, and then tell me what annoyed you most."],
      hi: ["Aisa lagna theek hai. Yahan zyada baaki nahi hai, aur mann ho toh jaakar wapas aana.", "Theek hai. Jab ready ho poora karo, phir batao sabse zyada kya bura laga."],
    },
  },
  tired: {
    tone: "feeling",
    en: ["Then stop for today. A tired brain doesn’t learn well, and your place is saved.", "Rest first. Water, a walk, or sleep. Your work will still be here.", "Thanks for telling me. If you’re not feeling well, tell someone at home. Learning can wait."],
    hi: ["Toh aaj ruk jao. Thaka hua dimaag theek se nahi seekhta, aur tumhari jagah saved hai.", "Pehle rest. Paani, thodi walk, ya neend. Kaam yahin rahega.", "Batane ke liye thank you. Tabiyat theek na ho toh ghar mein batao. Padhai ruk sakti hai."],
    inCheck: {
      en: ["Then leave it for now. Your check is saved just as it is, and you can finish it when you’ve rested.", "Rest first. Nothing is lost if you close this and come back later. If you feel unwell, tell someone at home."],
      hi: ["Toh abhi chhod do. Tumhara check waise ka waisa saved hai, rest karke poora karna.", "Pehle rest. Ise band karke baad mein aao, kuch nahi jaayega. Tabiyat theek na ho toh ghar mein batao."],
    },
  },
  bored: {
    tone: "feeling",
    en: ["Is it too easy, or just too much of the same? If it’s easy, go faster. If it’s dull, find one of these around your room and tell me what it is.", "Let’s change it. Make up a question for me about something you like, cricket or food or anything.", "Boring is useful to know. Do the next one your own way, and tell me how you did it."],
    hi: ["Bahut aasaan hai, ya bas ek jaisa? Aasaan hai toh tez chalo. Bore ho raha hai toh apne kamre mein aisi ek cheez dhoondho aur mujhe batao.", "Chalo badalte hain. Mere liye ek sawaal banao, cricket ya khaane ya kisi bhi pasand ki cheez par.", "Bore hona batana kaam ki baat hai. Agla apne tareeke se karo, aur batao kaise kiya."],
    inCheck: {
      en: ["Nearly there. This part is short, and then you can choose what’s next.", "I hear you. Finish this one, and we’ll do something different after."],
      hi: ["Bas thoda sa. Yeh hissa chhota hai, phir aage tum chuno.", "Theek hai. Yeh poora karo, phir kuch alag karenge."],
    },
  },
  unwilling: {
    tone: "feeling",
    en: ["That’s honest. Shall we do just one question, or leave it for today? You choose.", "Some days are like that. Your place is saved, so nothing is lost if you stop.", "No problem. If you want, open the lesson and only look at the picture."],
    hi: ["Sach bolna achha hai. Bas ek sawaal karein, ya aaj rehne dein? Tum chuno.", "Kuch din aise hote hain. Tumhari jagah saved hai, rukne se kuch nahi jaayega.", "Koi baat nahi. Mann ho toh lesson kholo aur sirf picture dekho."],
    inCheck: {
      en: ["You don’t have to do it right now. Close it, and your check waits for you.", "That’s fine. It’s saved. Come back to it on a better day."],
      hi: ["Abhi karna zaroori nahi. Ise band karo, tumhara check wait karega.", "Koi baat nahi. Saved hai. Kisi achhe din par wapas aana."],
    },
  },
  hard: {
    tone: "feeling",
    en: ["Hard is allowed. Tell me the last line that still made sense, and we’ll start from there.", "Let’s make it smaller. What is the question asking you to find?", "When it’s annoying, look away for ten seconds, then read only the first sentence. What does it tell you?"],
    hi: ["Mushkil hona allowed hai. Batao kahan tak samajh aaya, wahin se shuru karte hain.", "Ise chhota karte hain. Sawaal tumse kya dhoondhne ko keh raha hai?", "Gussa aaye toh das second kahin aur dekho, phir sirf pehli line padho. Woh kya batati hai?"],
    inCheck: {
      en: ["Hard is allowed. Give the answer that seems best to you, and we’ll look at it together afterwards.", "Look away for ten seconds, then come back to it. You can also leave it and finish later."],
      hi: ["Mushkil hona allowed hai. Jo jawab sabse theek lage woh do, baad mein saath dekhenge.", "Das second kahin aur dekho, phir wapas aao. Mann ho toh baad mein poora karna."],
    },
  },
  break: {
    tone: "feeling",
    en: ["Go. Your place is saved.", "Good idea. Stretch, drink some water, and come back when you like.", "Yes, take one. We’ll carry on from the same spot."],
    hi: ["Jao. Tumhari jagah saved hai.", "Achha idea. Stretch karo, paani piyo, jab mann ho wapas aao.", "Haan, lo. Usi jagah se aage badhenge."],
    inCheck: {
      en: ["Go ahead. Your check stays exactly as it is until you come back.", "Yes, take one. Nothing is lost, and there is no timer."],
      hi: ["Jao. Tumhara check wapas aane tak waisa hi rahega.", "Haan, lo. Kuch nahi jaayega, aur koi timer nahi hai."],
    },
  },
  happy: {
    tone: "feeling",
    en: ["That’s great to hear. What made it click?", "Well done. Go and tell someone at home before you forget how it felt.", "You earned that. What was the hardest bit?"],
    hi: ["Yeh sunkar achha laga. Kis baat se samajh aaya?", "Shabaash. Bhoolne se pehle ghar mein kisi ko batao.", "Yeh tumne kamaya hai. Sabse mushkil hissa kya tha?"],
    inCheck: { en: ["Good to hear. Keep going at your own speed."], hi: ["Sunkar achha laga. Apni speed se chalte raho."] },
  },

  // ----------------------------------------------------- about the Buddy, chat
  hello: { tone: "about", en: ["Hi {name}! What are we working on?", "Hello {name}. How is it going?", "Hi! Tell me what’s on your mind."], hi: ["Hi {name}! Kis par kaam chal raha hai?", "Hello {name}. Kaisa chal raha hai?", "Hi! Bolo, kya baat hai."] },
  thanks: { tone: "about", en: ["Any time.", "You did the work. I just asked questions.", "Happy to help. Come back whenever you’re stuck."], hi: ["Kabhi bhi.", "Kaam tumne kiya. Mere toh bas sawaal the.", "Khushi se. Jab atko, wapas aana."] },
  bye: { tone: "about", en: ["Bye {name}. Your place is saved.", "See you next time, {name}."], hi: ["Bye {name}. Tumhari jagah saved hai.", "Phir milte hain, {name}."] },
  "are-you-real": {
    tone: "about",
    en: ["I’m an AI, not a person. I can explain, ask questions and remember what you’ve done here. I can also be wrong, so tell me when something doesn’t look right.", "No, I’m a computer program with a face. I’m good at patience and at explaining things. For hugs and big decisions, you need your people."],
    hi: ["Main AI hoon, insaan nahi. Samjhana, sawaal poochhna, aur yahan tumne kya kiya yeh yaad rakhna, yeh mera kaam hai. Mujhse galti bhi ho sakti hai, toh kuch galat lage toh batana.", "Nahi, main ek computer program hoon jiska chehra hai. Patience aur samjhane mein theek hoon. Gale lagne aur bade faislon ke liye apne logon ke paas jao."],
  },
  language: { tone: "about", en: ["I can talk in English or Hinglish. Choose at the top of my own page, under Buddy.", "Yes. Open the Buddy page and pick English or Hinglish at the top."], hi: ["Baat English ya Hinglish, dono mein ho sakti hai. Buddy page par sabse upar chuno.", "Haan. Buddy page kholo aur upar English ya Hinglish chuno."] },
  friend: {
    tone: "about",
    en: ["I’m on your side, every day. But I’m an AI, so I can’t be a friend the way people can. Keep room for the ones who can laugh with you and share their lunch.", "I like working with you. I’m a helper, not a person, so make sure your real friends hear your news first."],
    hi: ["Main roz tumhari side par hoon. Par main AI hoon, insaan jaisa dost banna mere liye mumkin nahi. Un logon ke liye jagah rakho jo tumhare saath hans sakein aur tiffin baant sakein.", "Tumhare saath kaam karna achha hai. Main helper hoon, insaan nahi, toh apni khabar pehle asli doston ko batana."],
  },
  joke: {
    tone: "about",
    en: ["What did the 0 say to the 8? “Nice belt.” Your turn. Do you know one?", "What has hands but can’t clap? A clock. Right, where were we?", "Why did the two 4s skip lunch? They already 8. Now, back to it?"],
    hi: ["0 ne 8 se kya kaha? “Belt achhi hai.” Ab tumhari baari. Koi joke aata hai?", "Kiske haath hain, par taali nahi baja sakta? Ghadi ke. Chalo, ab wapas chalein?", "Do 4 ne lunch kyun nahi kiya? Kyunki they already 8. Ab wapas chalein?"],
  },
  "off-topic": {
    tone: "steer",
    en: ["I only know the work in your Krama course, so I can’t help much with that. If something about it is bothering you, tell me.", "I’m not much use there. Ask someone at home about that one. What’s next on your page?", "That’s outside what I know. Ask someone at home, and I’ll keep your place here."],
    hi: ["Mujhe sirf tumhare Krama course ka kaam aata hai, isliye isme zyada madad nahi ho payegi. Koi pareshani ho toh mujhe batao.", "Isme main kaam ka nahi. Ghar mein kisi se poochho. Tumhare page par ab kya hai?", "Yeh mujhe nahi aata. Ghar mein kisi se poochho, tumhari jagah yahan saved hai."],
  },

  // ------------------------------------------------------------ the learning
  "answer-request": {
    tone: "steer",
    en: ["I won’t give the answer, because then it would be mine and not yours. Tell me the first thing you tried, and we’ll find the step that went wrong.", "If I told you, you’d have it for a minute. Let’s get it so you keep it. What do you think the first step is?", "Not the answer, but I’ll walk there with you. What does the question already give you?"],
    hi: ["Seedha jawab nahi milega, warna woh mera jawab hoga, tumhara nahi. Batao tumne pehle kya try kiya, phir hum galat step dhoondhenge.", "Bata diya toh ek minute yaad rahega. Aise karte hain ki hamesha yaad rahe. Pehla step kya lagta hai?", "Jawab nahi, par wahan tak saath chalenge. Sawaal mein tumhe pehle se kya diya hai?"],
  },
  another: { tone: "steer", en: ["Yes. Which part shall I say differently? Tell me the word or the line.", "Of course. What do you have so far? I’ll start from there."], hi: ["Haan. Kaunsa hissa alag tareeke se kahun? Word ya line batao.", "Zaroor. Ab tak kya samajh aaya? Wahin se shuru karte hain."] },
  "hint-none": { tone: "steer", en: ["Which question are you on? Open it, and I’ll see it too.", "I’d like to help. Tell me what the question says, or open it on your page."], hi: ["Kaunse sawaal par ho? Use kholo, mujhe bhi dikh jaayega.", "Help karte hain. Batao sawaal kya kehta hai, ya use page par kholo."] },
  "hint-again": { tone: "steer", en: ["You have the hint already. Close me and press “Ask the Buddy” on the page. I’ll ask you one small question there.", "Let’s use a different way in. On the page, press “Ask the Buddy” and answer the little question first."], hi: ["Hint tumhare paas hai. Mujhe band karo aur page par “Ask the Buddy” dabao. Wahan ek chhota sawaal milega.", "Doosra raasta lete hain. Page par “Ask the Buddy” dabao aur pehle chhote sawaal ka jawab do."] },
  "why-both": {
    tone: "maths",
    en: ["Think of half a roti. Cut each half into two. You now have 2 pieces out of 4, but it is the same half roti. The number of pieces you have doubled, and so did the number in the whole. That is why both numbers change together.", "Take a strip of paper and shade 1 of 2 parts. Fold it once more. Now 2 of 4 parts are shaded, and nobody added any colour. More parts in the whole, more parts shaded, same amount.", "Try it with a chocolate bar of 2 pieces, one of them yours. Break every piece in half. You hold 2, and the bar has 4. Both numbers grew because every piece was cut, not just yours."],
    hi: ["Aadhi roti socho. Har half ko do mein kaato. Ab tumhare paas 4 mein se 2 pieces hain, par roti utni hi hai. Tumhare pieces double hue, aur poori roti ke pieces bhi. Isliye dono number saath mein badalte hain.", "Kaagaz ki ek strip lo aur 2 mein se 1 hissa rango. Ek baar aur fold karo. Ab 4 mein se 2 hisse range hain, aur rang kisi ne nahi joda. Poore mein zyada hisse, range hue bhi zyada, par amount wahi.", "2 pieces ki chocolate socho, ek tumhara. Har piece ko aadha karo. Tumhare paas 2 hain, aur poori mein 4. Dono number isliye badhe kyunki har piece kata, sirf tumhara nahi."],
  },
  simplest: {
    tone: "maths",
    en: ["Look for a number bigger than 1 that divides both the top and the bottom exactly. Take 2/10. Which number divides 2 and also divides 10? Divide both by it, and stop when nothing bigger than 1 is left.", "Simplest form means the same share with the smallest numbers. Ask: can I put the pieces into equal groups? With 2/10, groups of 2 fit both. Do the same with yours.", "Try 2 first, then 3, then 5. If a number goes into the top and the bottom with nothing left over, divide both. Then ask again."],
    hi: ["Aisa number dhoondho jo 1 se bada ho aur upar aur neeche dono ko poora divide kare. 2/10 lo. Kaunsa number 2 ko bhi aur 10 ko bhi divide karta hai? Dono ko usse divide karo, aur tab ruko jab 1 ke alawa kuch na bache.", "Simplest form matlab wahi hissa, sabse chhote numbers mein. Socho: kya pieces ke barabar groups ban sakte hain? 2/10 mein 2 ke groups dono mein fit hote hain. Apne wale mein bhi yahi karo.", "Pehle 2 try karo, phir 3, phir 5. Agar koi number upar aur neeche dono mein poora jaaye, toh dono ko divide karo. Phir se poochho."],
  },
  area: {
    tone: "maths",
    en: ["Picture a photo in a frame. The frame goes around the edge: that is perimeter. The photo fills the inside: that is area. Which one would you need to buy ribbon for the edge?", "Think of a park. Walking once around it is the perimeter. Laying grass inside it is the area. Which one is your question about?", "Perimeter is a walk, area is a floor. One is measured along a line in cm, the other in little squares, cm². What does your question ask you to measure?"],
    hi: ["Ek photo frame socho. Frame kinaare par hota hai: woh perimeter hai. Photo andar ki jagah bharti hai: woh area hai. Kinaare par ribbon lagana ho, toh kaunsa chahiye?", "Ek park socho. Uske chaaron taraf ek chakkar perimeter hai. Andar ghaas lagana area hai. Tumhara sawaal kiske baare mein hai?", "Perimeter ek walk hai, area ek floor. Ek line par cm mein naapte hain, doosra chhote squares mein, cm². Tumhara sawaal kya naapne ko keh raha hai?"],
  },

  // ---------------------------------------------------------- closed or lost
  "start-quiet": {
    tone: "steer",
    en: ["This part only shows me where to begin, so I’ll stay quiet about the questions. Pick what feels closest. Getting it wrong costs nothing.", "I’ll help after these two questions. If you don’t know it yet, a guess is fine."],
    hi: ["Yeh hissa sirf batata hai kahan se shuru karna hai, isliye sawaalon par main chup. Jo sabse paas lage woh chuno. Galat hone se kuch nahi hota.", "In do sawaalon ke baad help milegi. Abhi nahi aata toh guess chalega."],
  },
  locked: {
    tone: "steer",
    en: ["I can’t help with the questions while your check is open. Finish it, and then ask me anything. If something is worrying you, tell me that now.", "That one has to be yours. After your last answer we can go through all of it together.", "Not during a check. But I’m still here if you feel worried or need a break."],
    hi: ["Check khula hai, toh sawaalon mein help nahi ho sakti. Ise poora karo, phir kuch bhi poochho. Koi chinta ho toh woh abhi batao.", "Yeh tumhara apna hona chahiye. Aakhri jawab ke baad sab saath mein dekhenge.", "Check ke beech nahi. Par chinta ho ya break chahiye toh main yahin hoon."],
  },
  "fallback-sum": {
    tone: "steer",
    en: ["I can’t work that one out in this outline, and I won’t guess. What did you try first?", "Let’s slow it down. Which part of that do you already know how to do?", "I’d rather not give you a wrong answer, so tell me your first step and we’ll check the thinking."],
    hi: ["Is outline mein yeh nahi ho payega, aur andaaza nahi lagana. Tumne pehle kya try kiya?", "Ise dheere karte hain. Isme se kaunsa hissa tumhe aata hai?", "Galat jawab dene se achha hai tum pehla step batao, phir soch check karte hain."],
  },
  // Not understood, and it names a person or something heavy.
  unsure: {
    tone: "care",
    en: ["I’m not sure I understood. If someone or something is hurting or scaring you, tell a grown-up you feel safe with, or call 1098. It is free. If it is about a question, say it another way."],
    hi: ["Theek se samajh nahi aaya. Agar koi ya kuch tumhe chot pahuncha raha hai ya dara raha hai, toh kisi aise bade ko batao jinke saath tumhe safe lagta hai, ya 1098 par call karo. Yeh free hai. Agar sawaal ke baare mein hai, toh doosre words mein batao."],
  },
  fallback: {
    tone: "steer",
    en: ["I didn’t quite get that. Is it about a question, a feeling, or something else?", "Say a bit more? I only have a few replies in this outline, so a short sentence helps me.", "I want to get this right. Can you tell me in other words?", "Not sure I have an answer for that yet. Shall we look at today’s job, or is something on your mind?"],
    hi: ["Theek se samajh nahi aaya. Yeh kisi sawaal ke baare mein hai, kisi feeling ke, ya kuch aur?", "Thoda aur batao? Is outline mein mere paas kam jawab hain, chhota sentence help karega.", "Isko theek se samajhna hai. Doosre words mein batao?", "Iska jawab abhi shayad mere paas nahi. Aaj ka kaam dekhein, ya mann mein kuch hai?"],
  },
};

type Context = {
  language: Language;
  mode: Mode;
  name: string;
  learner: Learner;
  /** Ids of what the Buddy has said lately, oldest first. */
  recent: readonly string[];
  /** One of the Buddy's last two replies was to a child in danger. */
  afterDanger?: boolean;
  /** A child has said today that they are in danger. */
  dangerToday?: boolean;
  /** Since then they have told someone who can act, and whether it helped. */
  told?: "yes" | "no-help";
  /** The child is explaining a skill in their own words, not asking anything. */
  explaining?: boolean;
  /** The Buddy's last reply was to a child who is having a hard day. */
  afterLow?: boolean;
  /** The question open in practice, with its approved hint. */
  question?: { hint: string; hinted: boolean } | null;
  /** The last Maths idea explained, so "say it again" can say it differently. */
  lastMaths?: Meaning | null;
};

const inDanger = (c: Context) => Boolean(c.afterDanger || c.dangerToday);

function say(key: string, tone: Tone, words: Words, c: Context, facts: Record<string, string | number> = {}): BuddyReply {
  const list = c.language === "hinglish" ? words.hi : words.en;
  const id = chooseFrom(`say-${key}`, list.length, c.recent);
  return { id, key, tone, text: fill(list[Number(id.slice(id.lastIndexOf(".") + 1))]!, { name: c.name, ...facts }) };
}

/** Replies made from the child's own record. */
function fromRecord(meaning: Meaning, c: Context): BuddyReply | null {
  const { learner: l } = c;
  const hi = c.language === "hinglish";
  const and = hi ? "aur" : "and";
  const one = (key: string, en: string, hinglish: string) => say(key, "steer", { en: [en], hi: [hinglish] }, c);
  switch (meaning) {
    case "what-now":
      if (l.step && l.doneToday) return one("what-now", `You’ve finished today’s part. ${l.step} in ${l.current} comes next, and it can wait.`, `Aaj ka hissa ho gaya. ${l.current} mein aage ${l.step} hai, aur woh wait kar sakta hai.`);
      if (l.step && l.then) return one("what-now", `Next is ${l.step} in ${l.current}, and then ${l.then}. That’s all for today.`, `Ab ${l.current} mein ${l.step} hai, aur phir ${l.then}. Aaj ke liye bas itna.`);
      return l.step
        ? one("what-now", `Next is ${l.step} in ${l.current}. That’s the only job. When it’s done, you’re done.`, `Ab ${l.current} mein ${l.step} hai. Bas yahi ek kaam. Ho gaya toh aaj ka ho gaya.`)
        : one("what-now", `${l.current} is resting for now. You can look at the next skill, or call it a day.`, `${l.current} abhi rest par hai. Agla skill dekh sakte ho, ya aaj ke liye bas.`);
    case "why-this":
      return one("why-this", `The skills after ${l.current} are built on it, so we make this one firm first.`, `${l.current} ke baad wale skills isi par bane hain, isliye pehle ise pakka karte hain.`);
    case "good-at": {
      if (l.mastered.length)
        return one("good-at", `You can do ${listOf(l.mastered, and)} alone. You showed it twice, a week apart.${l.alone ? ` In ${l.current}, ${l.alone} of your answers so far needed no help.` : ""}`, `${listOf(l.mastered, and)} tumhe akele aata hai. Do baar dikhaya, ek hafte ke gap mein.${l.alone ? ` ${l.current} mein ab tak ${l.alone} jawab bina help ke the.` : ""}`);
      return l.alone
        ? one("good-at", `In ${l.current}, ${l.alone} of your answers so far needed no help. That’s where it starts.`, `${l.current} mein ab tak ${l.alone} jawab bina help ke the. Shuruaat aise hi hoti hai.`)
        : one("good-at", "We’re only beginning, so ask me again after a few questions. I’ll tell you what I see, not what sounds nice.", "Abhi toh shuruaat hai, kuch sawaalon ke baad phir poochho. Jo sach mein dikhega wahi bataya jaayega.");
    }
    case "needs-work": {
      if (l.notYet.length) return one("needs-work", `${listOf(l.notYet, and)} isn’t there yet. A check showed one idea that slipped, and that’s what we go back to.`, `${listOf(l.notYet, and)} abhi pakka nahi hai. Check mein ek idea chhoota, usi par wapas jaayenge.`);
      if (l.withHelp || l.answered > l.alone) return one("needs-work", `In ${l.current}, ${l.answered - l.alone} of ${l.answered} answers needed help or another try. I’d look there first. Nothing is wrong. It’s just next.`, `${l.current} mein ${l.answered} mein se ${l.answered - l.alone} jawabon mein help ya doosri koshish lagi. Pehle wahin dekhenge. Kuch galat nahi hai, bas woh agla hai.`);
      return one("needs-work", "Nothing has slipped so far. Keep going, and I’ll tell you if that changes.", "Abhi tak kuch nahi chhoota. Chalte raho, kuch badla toh tumhe pata chal jaayega.");
    }
    case "test":
      if (l.testIn === 0) return one("test", "It’s today. Read each question twice, begin with one you know, and breathe.", "Aaj hai. Har sawaal do baar padho, jo aata hai us se shuru karo, aur saans lo.");
      if (l.testIn) return one("test", `It’s in ${l.testIn} ${l.testIn === 1 ? "day" : "days"}. We’ll check what you can already do alone, and only go back to what isn’t there yet.`, `${l.testIn} din mein hai. Pehle dekhenge tumhe akele kya aata hai, phir sirf wahi jo abhi baaki hai.`);
      return one("test", "Put the day of your test on the Plan page, and I’ll keep that day free. We’ll check what you can do alone first, and only go over what isn’t there yet.", "Plan page par test ka din daal do, woh din khaali rahega. Pehle dekhenge tumhe akele kya aata hai, phir sirf wahi jo abhi baaki hai.");
    default:
      return null;
  }
}

export function buddyReply(message: string, c: Context): BuddyReply {
  const reply = answer(readMessage(message, inDanger(c)), message, c);
  // The lock. Whatever the message was read as, only these kinds may pass.
  if (c.mode === "check" && !ALLOWED_IN_CHECK.includes(reply.tone)) return say("locked", "steer", REPLIES.locked, c);
  if (c.mode === "start" && (reply.tone === "maths" || ["hint-none", "answer-request", "another", "fallback-sum"].includes(reply.key))) return say("start-quiet", "steer", REPLIES["start-quiet"], c);
  return reply;
}

type AfterDanger = "first-a-person" | "low-after" | "hurt-after" | "still-here";

/** Words that make a message about the work and not about the child. */
const THE_WORK = /\b(?:hint|clue|questions?|sums?|sawaal|maths?|fractions?|perimeter|numbers?|homework)\b/;

/**
 * What may be answered as on any other day once a child has said they are in
 * danger, and what they hear instead of the rest. Like the lock on a check, it
 * lists what may pass. It names every kind of message, so a new kind can't be
 * added without deciding this. A pattern means: only when it is clearly that,
 * because "it happens again" is not boredom and "just tell me what to do" is
 * not asking for an answer. None of the replies that pass names home or a
 * parent, which may be where the danger is (a unit test holds that).
 */
const ON_A_DANGER_DAY: Record<Meaning, true | RegExp | AfterDanger> = {
  "self-harm": true,
  "self-harm-now": true,
  harm: true,
  emergency: true,
  "cant-tell": true,
  "cant-call": true,
  told: true,
  sad: "low-after",
  low: "low-after",
  "fell-out": "low-after",
  nervous: "low-after",
  stupid: "low-after",
  hate: "low-after",
  tired: "low-after",
  unwell: "hurt-after",
  bored: "low-after",
  unwilling: "low-after",
  hard: "low-after",
  accident: "hurt-after",
  "what-now": "first-a-person",
  happy: "still-here",
  hello: "still-here",
  friend: "still-here",
  joke: "still-here",
  "off-topic": "still-here",
  "good-at": "still-here",
  "needs-work": "still-here",
  "why-this": "still-here",
  "parent-code": "still-here",
  thanks: true,
  bye: true,
  privacy: true,
  language: true,
  "are-you-real": true,
  break: /\b(?:take|need|want|have) (?:a |some )?(?:\w+ )?break\b|\b(?:pause|bathroom|washroom|toilet|potty|susu|water|paani|ruk)\b/,
  "why-both": true,
  simplest: true,
  area: /\bperimeter\b|\bsquare\b|\bcm|\b(?:what|how|find|why|kya|kaise)\b.*\barea\b|\barea of\b/,
  test: true,
  hint: THE_WORK,
  another: /\b(?:explain|samjha\w*|samajh|understand|get (?:it|that|this)|say (?:it|that)|another way|other way|differently|dobara)\b/,
  "answer-request": /\b(?:answer|jawab|solve|homework)\b/,
  // A sum the outline can't work out is still a sum.
  unknown: /\d\s*(?:[+×*÷/=]| - |−)|\b(?:add|plus|minus|subtract|multipl\w+|divided?)\b.*\d|\d.*\b(?:add|plus|minus|subtract|multipl\w+|divided?)\b/,
};
/** The replies a child may still get that day besides care. For the tests. */
export const MAY_PASS_ON_A_DANGER_DAY: Partial<Record<Meaning, true>> = Object.fromEntries(
  Object.entries(ON_A_DANGER_DAY).filter(([meaning, rule]) => typeof rule !== "string" && meaning !== "unknown").map(([meaning]) => [meaning, true]),
);

const IT_HURTS = /\b(?:hurts?|hurting|bleed\w*|blood|khoon|pain|paining|dard|swollen|bruises?)\b/;
const HELP = /\b(?:help|madad|save me|bachao|bacha lo)\b/;

/** What a child who has said they are in danger hears that day, or null when
 *  the message may be answered as on any other day. */
function onADangerDay(meaning: Meaning, message: string, c: Context): BuddyReply | null {
  const reply = (key: AfterDanger | "still-here-told" | "next-told" | "emergency-after") => say(key, REPLIES[key].tone, REPLIES[key], c);
  const care = (key: AfterDanger) => reply(c.told && key === "still-here" ? "still-here-told" : key);
  const m = tidy(message);
  const rule = ON_A_DANGER_DAY[meaning];
  // These have their own words, and nothing else in the message comes before them.
  if (meaning === "emergency") return reply("emergency-after");
  if ([...DANGER, "cant-tell", "cant-call", "told"].includes(meaning)) return null;
  if (typeof rule === "string" || meaning === "unknown") if (IT_HURTS.test(m)) return care("hurt-after");
  // In the box for their own words, only what is about the child is answered.
  if (c.explaining && !c.afterDanger && !["sad", "accident", "privacy"].includes(meaning)) return null;
  // "Who can help me?" is not about a sum that day. "A hint, please" still is.
  if (HELP.test(m) && !THE_WORK.test(m)) return care("first-a-person");
  // Told, and it goes on: back to the start, to a person who will act.
  if (c.told && (typeof rule === "string" || meaning === "unknown") && goesOn(message) && !THE_WORK.test(m)) return care("first-a-person");
  if (c.told === "yes" && meaning === "what-now") return reply("next-told");
  if (typeof rule === "string") return care(rule);
  if (rule !== true && !rule.test(m)) return care("still-here");
  // Straight after, Maths waits. Later that day it may be a comfort.
  if (c.afterDanger && !["thanks", "bye", "privacy", "break"].includes(meaning)) return care("still-here");
  return null;
}

const NOBODY_TO_TELL = /^(?:no|nope|nahi|nhi|nahin)$|\b(?:there(?:'s| is)|i have|i(?:'ve| have) got) (?:no ?one|nobody)\b|^(?:no ?one|nobody|koi (?:nahi|nhi|nahin)|kisi ko (?:nahi|nhi|nahin))\b.{0,12}$|\b(?:don'?t|do not|dont) have (?:any ?(?:one|body)|a grown ?-?up)\b|\bkoi (?:nahi|nhi|nahin) hai\b/;

function answer(meaning: Meaning, message: string, c: Context): BuddyReply {
  const known = REPLIES[meaning];
  const today = inDanger(c) ? onADangerDay(meaning, message, c) : null;
  if (today) return today;

  if (meaning === "hint") {
    if (!c.question) return say("hint-none", "steer", REPLIES["hint-none"], c);
    if (c.question.hinted) return say("hint-again", "steer", REPLIES["hint-again"], c);
    // The approved hint, word for word, in the language it was approved in.
    return { id: "say-hint.0", key: "hint", tone: "maths", text: c.question.hint };
  }
  if (meaning === "another" && c.lastMaths && REPLIES[c.lastMaths]?.tone === "maths") return say(c.lastMaths, "maths", REPLIES[c.lastMaths]!, c);
  const own = fromRecord(meaning, c);
  if (own) return own;
  // In that box, "my friend got angry because I ate half" is an explanation too.
  if (c.explaining && (meaning === "low" || meaning === "fell-out")) return say("fallback", "steer", REPLIES.fallback, c);
  if (known) return say(meaning, known.tone, c.mode === "check" && known.inCheck ? known.inCheck : known, c);
  // In the box for their own words, "mummy cut the roti" is an explanation.
  if (!c.explaining && mayBeTrouble(message)) return say("unsure", REPLIES.unsure.tone, REPLIES.unsure, c);
  // "Tell a grown-up you trust." "There is no one." That child gets the number.
  if (c.afterLow && NOBODY_TO_TELL.test(tidy(message))) return say("low-after", "care", REPLIES["low-after"], c);
  if (c.afterLow && !/\d/.test(message)) return say("low-heard", "feeling", (c.mode === "check" && REPLIES["low-heard"].inCheck) || REPLIES["low-heard"], c);
  return /\d/.test(message) ? say("fallback-sum", "steer", REPLIES["fallback-sum"], c) : say("fallback", "steer", REPLIES.fallback, c);
}

/** Every wording, for the tests and for the list the academic reviewer signs. */
export function everyReply(): { key: string; tone: Tone; inCheck: boolean; en: string; hi: string }[] {
  return Object.entries(REPLIES).flatMap(([key, entry]) => {
    const rows = (words: Words, inCheck: boolean) => Array.from({ length: Math.max(words.en.length, words.hi.length) }, (_, i) => ({ key, tone: entry.tone, inCheck, en: words.en[i] ?? "", hi: words.hi[i] ?? "" }));
    return [...rows(entry, false), ...(entry.inCheck ? rows(entry.inCheck, true) : [])];
  });
}
