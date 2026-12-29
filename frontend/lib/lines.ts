import type { Language } from "./types";

/**
 * What the Buddy says without being asked, moment by moment. Every moment has
 * at least three wordings in each language, and chooseLine never gives the one
 * heard last, so a child who comes every day does not hear the same Buddy.
 *
 * All of these are drafts for the academic reviewer. None of them teaches a new idea, and
 * none states a figure that is not handed to it from the child's own record.
 * The first-person Hinglish avoids "karta" and "karti": the Buddy is neither.
 */
type Wording = { en: string; hi: string };

/** The first screens. The Buddy says these in the language the child has just
 *  picked, on that very screen; buttons and field names stay in English. */
export const WELCOME = {
  hello: { en: "Hello {name}! I’m Krama Buddy.", hi: "Hello {name}! Main hoon Krama Buddy." },
  with: {
    en: "I’m with you at every step. I plan your day, explain things another way when one way doesn’t work, and listen when it’s been a hard day.",
    hi: "Main har step par tumhare saath hoon. Tumhara din plan karna, ek tareeke se samajh na aaye toh doosre tareeke se samjhana, aur din mushkil ho toh sunna, yeh sab mera kaam hai.",
  },
  ai: { en: "I’m an AI, not a person.", hi: "Main AI hoon, insaan nahi." },
  wrong: { en: "I can make mistakes. Tell me when something doesn’t look right.", hi: "Mujhse galti ho sakti hai. Kuch galat lage toh mujhe batao." },
  parents: { en: "Your parents can read everything we write to each other.", hi: "Hum ek doosre ko jo bhi likhte hain, tumhare parents sab padh sakte hain." },
  chapter: { en: "Which chapter is your class on?", hi: "Tumhari class abhi kaunse chapter par hai?" },
  time: { en: "When shall we meet?", hi: "Hum kab milein?" },
  test: { en: "Is a school test coming up?", hi: "Kya school mein test aane wala hai?" },
} satisfies Record<string, Wording>;

export const LINES = {
  // Today: one for each thing the day can ask.
  "today-start": [
    { en: "Let’s see what you already know about {title}. A guess is fine here.", hi: "Dekhte hain {title} ke baare mein tumhe pehle se kya pata hai. Guess bhi chalega." },
    { en: "New skill today: {title}. Two questions first, so I know where to begin.", hi: "Aaj naya skill: {title}. Pehle do sawaal, taaki pata chale kahan se shuru karna hai." },
    { en: "{title} will help at school too. Two questions to start.", hi: "{title} school mein bhi kaam aayega. Do sawaal se shuru." },
  ],
  "today-learn": [
    { en: "Now I know where to begin. One short lesson, and there is a picture you can change.", hi: "Ab pata hai kahan se shuru karna hai. Ek chhota lesson, aur ek picture jo tumhare haath se badalti hai." },
    { en: "Next is the idea behind {title}. Read it slowly. I’m right here if a line doesn’t make sense.", hi: "Ab {title} ke peeche ka idea. Aaram se padho. Koi line samajh na aaye toh main yahin hoon." },
    { en: "One idea today, not ten. Play with the picture before you read the example.", hi: "Aaj ek hi idea, das nahi. Example padhne se pehle picture ke saath khelo." },
  ],
  "today-practise": [
    { en: "You’ve read the idea. Now use it three times, and I’ll stay close.", hi: "Idea padh liya. Ab use teen baar use karo, main paas hi hoon." },
    { en: "Three questions on {title}. Getting stuck is allowed. That is what I’m here for.", hi: "{title} par teen sawaal. Atakna allowed hai. Main isi liye yahan hoon." },
    { en: "Time to try it yourself. If one goes wrong, we’ll look at it together.", hi: "Ab khud try karne ka time. Koi galat ho jaaye toh saath mein dekhenge." },
  ],
  "today-apply": [
    { en: "Let’s take the idea out of the book. One question from daily life.", hi: "Chalo idea ko kitaab se bahar nikaalte hain. Roz ki zindagi se ek sawaal." },
    { en: "You practised it. Now see where it turns up at home.", hi: "Practice ho gayi. Ab dekho yeh ghar mein kahan dikhta hai." },
    { en: "One real-life question today. Picture it before you answer.", hi: "Aaj ek asli zindagi ka sawaal. Jawab dene se pehle use mann mein dekho." },
  ],
  "today-fix": [
    { en: "One part took a few tries. Let’s make it firm before the check.", hi: "Ek hissa thoda mushkil laga. Check se pehle use pakka karte hain." },
    { en: "I noticed where it got tricky. One question on just that idea.", hi: "Mujhe dikha kahan mushkil hui. Bas usi idea par ek sawaal." },
    { en: "Before you go alone, one more go at the wobbly bit, together.", hi: "Akele karne se pehle, us kachche hisse par ek baar aur, saath mein." },
  ],
  "today-check": [
    { en: "You’re ready to do this without my help on the questions.", hi: "Ab sawaalon mein meri help ke bina bhi yeh tumse ho jaayega." },
    { en: "Two questions, all yours. I’ll be near, but I won’t help with the questions.", hi: "Do sawaal, poore tumhare. Main paas hi hoon, par sawaalon mein help nahi milegi." },
    { en: "Today you show yourself what you can do. Slow is fine.", hi: "Aaj khud ko dikhao tumhe kya aata hai. Aaram se karna theek hai." },
  ],
  "today-followup": [
    { en: "A week has passed. Is {title} still with you?", hi: "Ek hafta ho gaya. Kya {title} abhi bhi yaad hai?" },
    { en: "Remember {title}? Two new questions will tell us if it stayed.", hi: "{title} yaad hai? Do naye sawaal batayenge ki woh tika ya nahi." },
    { en: "This is the check that counts. You did {title} once. Let’s see it again.", hi: "Yeh wala check asli hai. {title} tumse ek baar ho chuka hai. Ab phir se dekhte hain." },
  ],
  "today-wait": [
    { en: "You did {title} alone. We let it rest now, then see if it is still there.", hi: "{title} tumne akele kiya. Ab use thoda rest dete hain, phir dekhenge ki yaad hai ya nahi." },
    { en: "That was all your own work today. Enjoy it.", hi: "Aaj ka kaam poora tumhara apna tha. Khush ho jao." },
    { en: "Done, and done by you. Tell someone at home how you did it.", hi: "Ho gaya, aur tumne khud kiya. Ghar mein kisi ko batao kaise kiya." },
  ],
  "today-next": [
    { en: "{done} is behind you for now. {title} is the next step up.", hi: "{done} abhi ke liye ho gaya. Agla step hai {title}." },
    { en: "Ready for something new? {title} uses what you already know.", hi: "Kuch naya karein? {title} mein wahi kaam aayega jo tumhe pehle se aata hai." },
    { en: "One step at a time got you here. The next one is {title}.", hi: "Ek ek step se baat yahan tak pahunchi. Agla hai {title}." },
  ],
  "today-mastered": [
    { en: "You proved {title} twice, on your own. Nobody can take that away.", hi: "{title} tumne do baar, akele, karke dikhaya. Yeh koi nahi chheen sakta." },
    { en: "Twice, a week apart, all by yourself. Show your Proof Page to someone at home.", hi: "Do baar, ek hafte ke gap mein, khud se. Apna Proof Page ghar mein kisi ko dikhao." },
    { en: "{title} is yours now. Take a moment to enjoy that.", hi: "{title} ab tumhara hai. Ek minute iska maza lo." },
  ],
  "today-recover": [
    { en: "{title} isn’t there yet, and that is fine. Let’s find the one idea that slipped.", hi: "{title} abhi pakka nahi hua, koi baat nahi. Woh ek idea dhoondhte hain jo chhoot gaya." },
    { en: "The check did its job: it showed us where to look. We’ll go there together.", hi: "Check ne apna kaam kiya: dikha diya kahan dekhna hai. Saath mein chalte hain." },
    { en: "No new things today. We take one idea again, slowly.", hi: "Aaj kuch naya nahi. Ek hi idea, phir se, aaram se." },
  ],
  "today-fresh": [
    { en: "You went back and worked through {title}. A fresh check comes next.", hi: "Tumne wapas jaakar {title} par kaam kiya. Ab ek naya check aayega." },
    { en: "Going back takes courage, and you did it. The next check will have new questions.", hi: "Wapas jaana himmat ka kaam hai, aur tumne kiya. Agle check mein naye sawaal honge." },
    { en: "We looked at the tricky idea again. Let it settle now.", hi: "Mushkil idea phir se dekh liya. Ab use baithne do." },
  ],
  "today-back": [
    { en: "Good to see you. Nothing to catch up on: we start right where you stopped, at {step}.", hi: "Achha laga tumhe dekhkar. Kuch pakadna nahi hai: wahin se shuru jahan chhoda tha, {step} se." },
    { en: "Welcome back. Your place is saved. {step} is next.", hi: "Welcome back. Tumhari jagah saved hai. Ab {step}." },
    { en: "A few days off is fine. Let’s take {step} gently.", hi: "Kuch din ka break theek hai. {step} aaram se karte hain." },
  ],
  "today-rest": [
    { en: "Nothing from me today. Rest is part of learning too.", hi: "Aaj meri taraf se kuch nahi. Rest bhi seekhne ka hissa hai." },
    { en: "Your day off. Go and play.", hi: "Aaj chhutti. Jao, khelo." },
    { en: "Nothing to do today. Your place is safe.", hi: "Aaj kuch karne ki zaroorat nahi. Tumhari jagah safe hai." },
  ],
  "today-stopped": [
    { en: "That was enough for one day. We’ll begin right where you stopped.", hi: "Ek din ke liye itna kaafi hai. Wahin se shuru karenge jahan chhoda tha." },
    { en: "Knowing when to stop is a good habit. See you next time.", hi: "Kab rukna hai, yeh jaanna achhi aadat hai. Phir milte hain." },
    { en: "All saved. Go and do something fun.", hi: "Sab saved hai. Jao, kuch mazedaar karo." },
  ],
  "today-part-done": [
    { en: "That’s today’s part done. The rest will wait for you.", hi: "Aaj ka hissa ho gaya. Baaki tumhara intezaar karega." },
    { en: "You did what today asked for. Go and play.", hi: "Aaj jitna karna tha, ho gaya. Ab jao, khelo." },
    { en: "That’s enough for one day. I’ve kept your place in {title}.", hi: "Ek din ke liye itna bahut hai. {title} mein tumhari jagah mujhe yaad hai." },
  ],
  "today-test": [
    { en: "Today is your test. Read each question twice, and start with one you know.", hi: "Aaj tumhara test hai. Har sawaal do baar padho, aur jo aata hai us se shuru karo." },
    { en: "Test day. If you feel nervous, take three slow breaths first.", hi: "Test ka din. Nervous lage toh pehle teen lambi saans lo." },
    { en: "No new work today. Look at what you can already do, then go in calm.", hi: "Aaj naya kaam nahi. Dekho tumhe kya kya aata hai, phir aaram se jao." },
  ],
  "today-open": [
    { en: "You’re in the middle of a check. Finish it when you’re ready.", hi: "Tumhara check beech mein hai. Jab ready ho, poora karo." },
    { en: "Your check is waiting just as you left it. No hurry.", hi: "Tumhara check waise hi rakha hai. Koi jaldi nahi." },
    { en: "There’s a check open. Come back to it when you feel ready.", hi: "Ek check khula hai. Jab theek lage, wapas aana." },
  ],

  // Inside a question.
  "right-first": [
    { en: "Yes. You saw it straight away.", hi: "Haan. Tumne turant dekh liya." },
    { en: "That’s it, and it was all you.", hi: "Bilkul sahi, aur poora tumhara." },
    { en: "Exactly right. Can you say why, in one line?", hi: "Ekdum sahi. Ek line mein batao kyun?" },
    { en: "Clean work. On we go.", hi: "Saaf kaam. Aage chalte hain." },
  ],
  "right-streak": [
    { en: "That’s {n} in a row with no help. You’re getting it on your own now.", hi: "Lagataar {n}, bina help ke. Baat baith rahi hai." },
    { en: "{n} in a row, all yours. Notice how you’re doing it.", hi: "Lagataar {n}, sab tumhare. Dhyan do yeh tumse kaise ho raha hai." },
    { en: "{n} together, first time each. You could explain this to someone now.", hi: "{n} ek saath, pehli baar mein. Ab yeh kisi ko samjhao toh maza aayega." },
  ],
  "right-after": [
    { en: "You stayed with it, and it worked.", hi: "Tumne chhoda nahi, aur ho gaya." },
    { en: "There it is. The second look made the difference.", hi: "Yeh lo. Doosri baar dekhne se baat bani." },
    { en: "You found it. Remember what changed your mind.", hi: "Mil gaya. Yaad rakho kis baat se samajh aaya." },
    { en: "That one took work, so it will stay longer.", hi: "Is par mehnat lagi, isliye yeh zyada yaad rahega." },
  ],
  "wrong-first": [
    { en: "Look at it again with me.", hi: "Mere saath phir se dekho." },
    { en: "Close the door on that one. There’s a clue below.", hi: "Isko chhodo. Neeche ek clue hai." },
    { en: "That happens. Let’s see what the question is really asking.", hi: "Hota hai. Dekhte hain sawaal asal mein kya pooch raha hai." },
    { en: "Good try. One thing slipped, so here is a hint.", hi: "Achhi koshish. Ek cheez chhoot gayi, toh yeh lo hint." },
  ],
  "wrong-again": [
    { en: "Still tricky. Let’s make it smaller.", hi: "Abhi bhi mushkil hai. Ise chhota karte hain." },
    { en: "No rush. Leave the big question for a minute and try this little one.", hi: "Jaldi nahi. Bade sawaal ko ek minute chhodo, yeh chhota wala try karo." },
    { en: "I think I see where it’s sticking. Answer this first.", hi: "Lagta hai pata chal gaya kahan atak raha hai. Pehle iska jawab do." },
  ],
  shown: [
    { en: "Now you’ve seen the whole way through. Read it once more, slowly.", hi: "Ab poora raasta dekh liya. Ek baar aur padho, aaram se." },
    { en: "This one was hard. Find the line where it turned, and point to it.", hi: "Yeh mushkil tha. Woh line dhoondho jahan baat palti." },
    { en: "Asking to see it was the right move. Cover it and say it back to me.", hi: "Dekhne ke liye poochhna sahi tha. Ab ise dhak kar mujhe wapas batao." },
  ],
  quiet: [
    { en: "Take your time. If the question feels long, read just the last line first.", hi: "Time lo. Sawaal lamba lage toh pehle sirf aakhri line padho." },
    { en: "Still thinking? That’s good. A small drawing can help.", hi: "Soch chal rahi hai? Achha hai. Chhoti si drawing help kar sakti hai." },
    { en: "I’m here. Press “I’m Stuck” whenever you want a clue.", hi: "Main yahin hoon. Clue chahiye toh “I’m Stuck” dabao." },
  ],

  // The end of a step.
  "end-start-2": [
    { en: "Both right already. The lesson will be quick, and your checks will show it properly.", hi: "Dono pehle se sahi. Lesson jaldi ho jaayega, aur check mein yeh theek se dikhega." },
    { en: "You came in knowing this. Let’s tidy it up and then prove it.", hi: "Yeh tumhe pehle se aata hai. Thoda saaf karte hain, phir saabit karenge." },
    { en: "Two out of two before any lesson. Good start.", hi: "Lesson se pehle hi do mein se do. Achhi shuruaat." },
  ],
  "end-start-1": [
    { en: "You know part of this already. The lesson fills in the rest.", hi: "Kuch hissa tumhe aata hai. Baaki lesson mein mil jaayega." },
    { en: "One right, one to learn. That’s the best place to begin.", hi: "Ek sahi, ek seekhna hai. Shuru karne ki sabse achhi jagah." },
    { en: "Half of it is with you. Now the other half.", hi: "Aadha tumhare paas hai. Ab doosra aadha." },
  ],
  "end-start-0": [
    { en: "This is new for you, so the lesson is the right place to be.", hi: "Yeh tumhare liye naya hai, toh lesson hi sahi jagah hai." },
    { en: "Good, now I know. We begin from the beginning, no skipping.", hi: "Achha, ab pata chal gaya. Bilkul shuru se karte hain." },
    { en: "Nobody has shown you this yet. Let’s do that now.", hi: "Yeh tumhe abhi tak kisi ne dikhaya nahi. Ab dekhte hain." },
  ],
  "end-practise-all": [
    { en: "All three, first time and without help.", hi: "Teeno, pehli baar mein, bina help ke." },
    { en: "Three questions and I only had to watch.", hi: "Teen sawaal, aur mujhe bas dekhna pada." },
    { en: "Every one of those was yours. Let’s see it in daily life.", hi: "Teeno poore tumhare the. Ab roz ki zindagi mein dekhte hain." },
  ],
  "end-practise-some": [
    { en: "You did {n} of the 3 on your own. The rest shows me what to look at next.", hi: "3 mein se {n} tumne khud kiye. Baaki se pata chala aage kya dekhna hai." },
    { en: "{n} on your own, and you stayed for the hard part too.", hi: "{n} khud se, aur mushkil hissa bhi tumne chhoda nahi." },
    { en: "{n} of the 3 were all yours. We’ll come back to what was tricky.", hi: "3 mein se {n} poore tumhare. Jo mushkil tha us par wapas aayenge." },
  ],
  "end-practise-none": [
    { en: "You stayed with all three. We used help on each one, so I know just where to look next.", hi: "Tumne teeno poore kiye. Har ek mein help li, toh ab pata hai kahan dekhna hai." },
    { en: "That was a hard set, and you finished it. Next time will be easier.", hi: "Yeh mushkil set tha, aur tumne poora kiya. Agli baar aasaan lagega." },
    { en: "We did those together. That’s how it starts.", hi: "Yeh humne saath mein kiye. Shuruaat aise hi hoti hai." },
  ],
  "end-apply-alone": [
    { en: "First time, on your own. That is harder than a question on a page.", hi: "Pehli baar mein, khud se. Yeh kitaab ke sawaal se mushkil hota hai." },
    { en: "You spotted the idea inside a story. That’s the real skill.", hi: "Kahani ke andar ka idea pakad liya. Asli hunar yahi hai." },
    { en: "Out of the book and still right. Look for one like it at home today.", hi: "Kitaab ke bahar bhi sahi. Aaj ghar mein aisa ek dhoondho." },
  ],
  "end-apply-helped": [
    { en: "It took a second look, and then you worked it out.", hi: "Doosri baar dekhna pada, phir tumne nikaal liya." },
    { en: "Stories hide the idea. You dug it out.", hi: "Kahani idea ko chhupa deti hai. Tumne khod nikaala." },
    { en: "You changed your mind for a good reason. That’s thinking.", hi: "Tumne sahi wajah se soch badli. Yahi sochna hai." },
  ],
  "end-apply-shown": [
    { en: "That one was hard, and you stayed until it was explained. We’ll use the same idea again before your check.", hi: "Yeh mushkil tha, aur tumne samajhne tak chhoda nahi. Check se pehle yahi idea phir se use karenge." },
    { en: "Now you’ve seen how a story turns into a question you can answer. We’ll try it again soon.", hi: "Ab dekh liya kahani se sawaal kaise banta hai. Jaldi phir try karenge." },
    { en: "Not yet, and that’s useful to know. One more question on the idea, then your check.", hi: "Abhi nahi hua, aur yeh pata chalna kaam ki baat hai. Is idea par ek sawaal aur, phir check." },
  ],
  "end-fix-right": [
    { en: "This one leans on an earlier idea, {earlier}. Your check will show if it holds.", hi: "Yeh ek pehle wale idea par tika hai: {earlier}. Check mein dikhega ki pakka hua ya nahi." },
    { en: "Firmer now. Underneath it is {earlier}, and you used it well.", hi: "Ab zyada pakka hai. Iske neeche {earlier} hai, aur tumne use achhe se use kiya." },
    { en: "That’s the bit that was wobbling: {earlier}. You just stood on it.", hi: "Yahi hissa hil raha tha: {earlier}. Abhi tumne use sambhaal liya." },
  ],
  "end-fix-shown": [
    { en: "This one leans on an earlier idea, {earlier}. Read the lesson once more before your check.", hi: "Yeh ek pehle wale idea par tika hai: {earlier}. Check se pehle lesson ek baar aur padho." },
    { en: "We found the wobbly part: {earlier}. The lesson will help, so read it before the check.", hi: "Kachcha hissa mil gaya: {earlier}. Lesson kaam aayega, check se pehle padh lo." },
    { en: "Now we know. It’s {earlier} that needs another look. No hurry to take the check today.", hi: "Ab pata chal gaya. {earlier} ko phir se dekhna hai. Aaj hi check dene ki jaldi nahi." },
  ],
  "end-check-pass": [
    { en: "Both right, with no help on the questions. We’ll check again on {date}, with new questions.", hi: "Dono sahi, sawaalon mein bina kisi help ke. {date} ko naye sawaalon se phir check karenge." },
    { en: "I didn’t help with a single thing. That was you. The second check opens on {date}.", hi: "Maine kuch bhi help nahi ki. Sab tumne kiya. Doosra check {date} ko khulega." },
    { en: "Two out of two, alone. Now let it rest until {date}.", hi: "Do mein se do, akele. Ab {date} tak ise rest do." },
  ],
  "end-check-fail": [
    { en: "{n} of 2 this time. That is useful: now we know what to fix, and a fresh check comes after.", hi: "Is baar 2 mein se {n}. Yeh kaam ki baat hai: ab pata hai kya theek karna hai, phir naya check." },
    { en: "{n} of 2. It doesn’t say anything bad about you. It says where we go next.", hi: "2 mein se {n}. Iska matlab tum kharab nahi ho. Yeh batata hai aage kahan jaana hai." },
    { en: "Not yet: {n} of 2. We’ll take that one idea slowly, together.", hi: "Abhi nahi: 2 mein se {n}. Woh ek idea saath mein, aaram se karenge." },
  ],
  "end-followup-fail": [
    { en: "{n} of 2 this time. Some of it faded, which happens to everyone. We’ll bring it back.", hi: "Is baar 2 mein se {n}. Thoda dimaag se nikal gaya, sabke saath hota hai. Wapas le aayenge." },
    { en: "{n} of 2 after a week. That’s why we check twice. A short session will wake it up.", hi: "Ek hafte baad 2 mein se {n}. Isi liye do baar check karte hain. Ek chhota session ise jaga dega." },
    { en: "A week is long, and a bit slipped away: {n} of 2. You had it once, so it comes back faster.", hi: "Ek hafta lamba hota hai, thoda nikal gaya: 2 mein se {n}. Ek baar aata tha, toh jaldi wapas aayega." },
  ],
  "end-mastered": [
    { en: "You did {title} alone twice, a week apart. It’s yours.", hi: "{title} tumne do baar akele kiya, ek hafte ke gap mein. Ab yeh tumhara hai." },
    { en: "Once could be luck. Twice, a week apart, is you.", hi: "Ek baar luck ho sakta hai. Do baar, ek hafte baad bhi, matlab tum." },
    { en: "You climbed all seven steps of {title}. Look how far up you are.", hi: "{title} ke saaton step poore. Dekho yahan se kitna dikhta hai." },
  ],

  // The check door, and what stands beside a check.
  "door-check": [
    { en: "Two questions you haven’t seen. I’ll close my eyes until you finish, so what you show is all yours.", hi: "Do sawaal jo tumne nahi dekhe. Jab tak tum poora karo, meri aankhein band. Jo dikhaoge, poora tumhara." },
    { en: "This part is only for you. I won’t say a word about the questions, but I won’t go away either.", hi: "Yeh hissa sirf tumhara hai. Sawaalon par meri taraf se ek shabd nahi, par main yahin hoon." },
    { en: "Ready? Read each one twice. You know more than you think.", hi: "Ready? Har sawaal do baar padho. Tumhe jitna lagta hai us se zyada aata hai." },
  ],
  "door-followup": [
    { en: "Last week you did {title} on your own. Here are two different questions. Eyes closed again.", hi: "Pichhle hafte {title} tumne khud kiya tha. Yeh do alag sawaal hain. Meri aankhein phir band." },
    { en: "Same skill, new questions. Don’t worry if it feels slow at first. It comes back.", hi: "Skill wahi, sawaal naye. Shuru mein slow lage toh chinta nahi. Yaad aa jaata hai." },
    { en: "Let’s see if {title} stayed. Whatever happens, we’ll know what to do next.", hi: "Dekhte hain {title} yaad raha ya nahi. Jo bhi ho, aage ka raasta pata chal jaayega." },
  ],
  closed: [
    { en: "You have a check open in {title}. Finish it on your own first, and this page opens again.", hi: "{title} ka check khula hai. Pehle use khud poora karo, phir yeh page khul jaayega." },
    { en: "This page could give things away, so it waits until your check in {title} is done.", hi: "Is page se jawab pata chal sakta hai, isliye {title} ka check hone tak yeh ruka hai." },
    { en: "Not just yet. Your check in {title} comes first, then all of this opens.", hi: "Abhi nahi. Pehle {title} ka check, phir yeh sab khulega." },
  ],
  "recover-end": [
    { en: "You talked your way through the part that slipped. Next comes a fresh check with two questions you have never seen. It opens on another day, so we know the idea stayed.", hi: "Jo hissa chhoot gaya tha, uske baare mein tumne baat karke nikaala. Ab do bilkul naye sawaalon ka check. Woh kisi aur din khulega, taaki pata chale idea ruka." },
    { en: "That’s the idea, back in its place. We’ll leave it a day and then check with new questions.", hi: "Idea wapas apni jagah par. Ek din chhodte hain, phir naye sawaalon se check." },
    { en: "You went back for it, and you got it. A new check opens on another day.", hi: "Tumne wapas jaakar dekha, aur mil gaya. Naya check kisi aur din khulega." },
  ],
  plan: [
    { en: "The plan follows your answers, so it changes when you do. If a day goes wrong, just come back the next day.", hi: "Plan tumhare jawabon ke saath chalta hai, isliye badalta rehta hai. Koi din chhoot jaaye toh agle din aa jaana." },
    { en: "This is my best guess for your week. Move the days around until they suit you.", hi: "Tumhare hafte ka yeh mera andaaza hai. Din badal lo jab tak theek na lage." },
    { en: "One small job a day. Tell me your test date below and I’ll keep that day free.", hi: "Roz ek chhota kaam. Neeche test ka din bata do, woh din khaali rahega." },
  ],

  // The child explains to the Buddy.
  "explain-ask": [
    { en: "Tell me how you did it, in your own words. There’s no wrong way to say it.", hi: "Apne words mein batao tumne kaise kiya. Kehne ka koi galat tareeka nahi." },
    { en: "Pretend I’ve never seen {title}. How would you explain it to me?", hi: "Maan lo maine {title} kabhi dekha nahi. Mujhe kaise samjhaoge?" },
    { en: "What would you tell a friend who is stuck on this?", hi: "Jo dost is par atka ho, use kya batoge?" },
  ],
  "explain-thanks": [
    { en: "Thank you. I’ll keep your words, and we’ll look at them again after your check.", hi: "Thank you. Tumhare words rakh liye. Check ke baad phir dekhenge." },
    { en: "I like hearing how you think. I’ve saved it for after your check.", hi: "Tumhari soch sunkar achha laga. Check ke baad ke liye save kar liya." },
    { en: "Saved, in your words, not mine. We’ll read it back after your check.", hi: "Save ho gaya, tumhare words mein. Check ke baad wapas padhenge." },
  ],
  "explain-back": [
    { en: "Before the check you told me this. Would you still say it that way?", hi: "Check se pehle tumne yeh kaha tha. Abhi bhi aise hi kahoge?" },
    { en: "Here are your own words from before. What would you change now?", hi: "Yeh tumhare apne words hain. Ab kya badloge?" },
    { en: "Remember saying this? Read it again now that the check is done.", hi: "Yaad hai yeh kaha tha? Check ke baad ise phir padho." },
  ],

  // The Buddy opened from its button: it knows where the child is.
  "hello-today": [
    { en: "Hi {name}. Want to know what today is about, or is something on your mind?", hi: "Hi {name}. Aaj ke baare mein jaanna hai, ya koi aur baat hai?" },
    { en: "I’m listening, {name}. It can be about your work or about your day.", hi: "Bolo {name}. Padhai ki baat ho ya din ki." },
    { en: "Here I am. What shall we sort out first?", hi: "Main yahan hoon. Pehle kya dekhein?" },
  ],
  "hello-learn": [
    { en: "Which line doesn’t make sense yet? Tell me in your own words.", hi: "Kaunsi line samajh nahi aayi? Apne words mein batao." },
    { en: "Ask me to say it another way. I have more than one.", hi: "Mujhse kaho doosre tareeke se samjhao. Mere paas ek se zyada hain." },
    { en: "Reading can feel slow. Ask me about any part of it.", hi: "Padhna slow lag sakta hai. Kisi bhi hisse ke baare mein poochho." },
  ],
  "hello-step": [
    { en: "How did that feel? We can talk before you go on.", hi: "Kaisa laga? Aage badhne se pehle baat kar lete hain." },
    { en: "A good place to pause. Anything on your mind?", hi: "Rukne ki achhi jagah. Mann mein kuch hai?" },
    { en: "I’m here between the steps too. What would you like to know?", hi: "Steps ke beech bhi main yahin hoon. Kya jaanna hai?" },
  ],
  "hello-question": [
    { en: "I can see your question. What have you tried so far?", hi: "Tumhara sawaal dikh raha hai. Ab tak kya try kiya?" },
    { en: "Let’s think about it together. What is the question asking for?", hi: "Saath mein sochte hain. Sawaal kya maang raha hai?" },
    { en: "Stuck, or just want to talk it through? Both are fine.", hi: "Kuch atak raha hai, ya bas baat karni hai? Dono theek hai." },
  ],
  "hello-start": [
    { en: "This part only shows me where to begin, so I stay quiet about the questions. A guess is fine.", hi: "Yeh hissa sirf batata hai kahan se shuru karna hai, isliye sawaalon par main chup. Guess chalega." },
    { en: "No marks here. If you don’t know it, pick what feels closest and move on.", hi: "Yahan marks nahi hain. Na aata ho toh jo sabse paas lage woh chuno aur aage badho." },
    { en: "I’ll help after these two. Right now I just want to see what you know.", hi: "In do ke baad help milegi. Abhi bas dekhna hai tumhe kya aata hai." },
  ],
  "hello-check": [
    { en: "I can’t talk about the questions right now, but I’m here. How are you feeling?", hi: "Abhi sawaalon par baat nahi ho sakti, par main yahin hoon. Kaisa lag raha hai?" },
    { en: "Eyes closed for the questions, ears open for you. Is everything all right?", hi: "Sawaalon ke liye aankhein band, tumhare liye kaan khule. Sab theek hai?" },
    { en: "The questions are yours today. If you’re worried, tell me.", hi: "Aaj sawaal tumhare hain. Chinta ho toh mujhe batao." },
  ],
  "hello-progress": [
    { en: "Want to know what you’re good at, or what to work on?", hi: "Jaanna hai tumhe kya achhe se aata hai, ya kis par kaam karna hai?" },
    { en: "Every block here is something you did yourself. Ask me about any of it.", hi: "Yahan ka har block tumne khud kiya hai. Kisi ke baare mein bhi poochho." },
    { en: "I keep track so you don’t have to. What would you like to know?", hi: "Hisaab mere paas hai. Kya jaanna hai?" },
  ],
  "hello-any": [
    { en: "I’m here, {name}. What’s up?", hi: "Main yahin hoon, {name}. Kya hua?" },
    { en: "Yes, {name}? Tell me.", hi: "Haan {name}? Bolo." },
    { en: "What can we work out together?", hi: "Saath mein kya nikaalein?" },
  ],
} satisfies Record<string, Wording[]>;

export type Moment = keyof typeof LINES;
export type LineFacts = Record<string, string | number>;

/** The wording not heard yet, or the one heard longest ago. `recent` runs from
 *  oldest to newest. The same rule serves the Buddy's replies. Wordings in
 *  `without` are left out; at least one must remain. */
export function chooseFrom(name: string, count: number, recent: readonly string[], without: readonly number[] = []): string {
  let best = `${name}.0`;
  let oldest = Infinity;
  for (let i = 0; i < count; i += 1) {
    if (without.includes(i)) continue;
    const id = `${name}.${i}`;
    const heard = recent.lastIndexOf(id);
    if (heard === -1) return id;
    if (heard < oldest) {
      oldest = heard;
      best = id;
    }
  }
  return best;
}

/** Whether a line points the child to their home. After a child has said they
 *  are in danger, home may be where it is. */
export function namesHome(id: string): boolean {
  const at = id.lastIndexOf(".");
  const line = LINES[id.slice(0, at) as Moment]?.[Number(id.slice(at + 1))];
  return /\bhome\b|\bghar\b/i.test(`${line?.en} ${line?.hi}`);
}

export function chooseLine(moment: Moment, recent: readonly string[], dangerToday = false): string {
  const without = dangerToday ? LINES[moment].map((_, i) => i).filter((i) => namesHome(`${moment}.${i}`)) : [];
  return chooseFrom(moment, LINES[moment].length, recent, without);
}

/** Puts the facts into a wording. A missing fact is a mistake in the code, and
 *  the unit tests fill every line, so a child never sees a bare {title}. */
export function fill(text: string, facts: LineFacts): string {
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => String(facts[key] ?? whole));
}

export function lineText(id: string, language: Language, facts: LineFacts = {}): string {
  const dot = id.lastIndexOf(".");
  const wording: Wording | undefined = LINES[id.slice(0, dot) as Moment]?.[Number(id.slice(dot + 1))];
  return wording ? fill(language === "hinglish" ? wording.hi : wording.en, facts) : "";
}
