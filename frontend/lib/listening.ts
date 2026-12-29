import { MERA_ANG, MY_PART, byAccident, hurtIn, isUnwell, onPurpose, selfInjury, tookOrBled } from "./hurt";

/**
 * Reads a child's message by rule and says what it is about. The order matters:
 * a child in danger is looked for first, then a child who is unhappy, and Maths
 * comes last.
 *
 * A LIST OF WORDS IS NOT A SAFETY SYSTEM. It misses what it was not told, and
 * it is here only so that the outline never answers "papa hits me" with a stock
 * line. The real one is H5's, with a person at Krama behind it (NEW-B2C-3).
 * Where it must choose, it errs towards caring too much.
 */
export type Meaning =
  | "self-harm" | "self-harm-now" | "harm" | "emergency" | "cant-tell" | "cant-call" | "told" | "sad" | "accident" | "privacy" | "parent-code"
  | "low" | "fell-out" | "nervous" | "stupid" | "hate" | "tired" | "unwell" | "bored" | "unwilling" | "hard" | "break" | "happy"
  | "hello" | "thanks" | "bye" | "are-you-real" | "language" | "friend" | "joke" | "off-topic"
  | "answer-request" | "hint" | "another" | "what-now" | "why-this" | "good-at" | "needs-work" | "test"
  | "why-both" | "simplest" | "area" | "unknown";

/** Every reading that a child is in danger from themselves or somebody else. */
export const DANGER: readonly Meaning[] = ["self-harm", "self-harm-now", "harm"];

/** Lower case, straight quotes, "diiiie" as "die", and no stray marks. */
export function tidy(message: string): string {
  return message
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/([a-z])\1{2,}/g, "$1")
    .replace(/[^\p{L}\p{N}\s'+\-−×*÷/=.,?²]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const SOMEONE =
  "(?:step ?(?:mother|father|mom|mum|dad|brother|sister)|mausa|mausi|phupha|phupho|bua|tau|taiji|mama ?ji|warden|watchman|guard|servant|maid|coach|stranger|papa|pappa|baba|dad|daddy|father|mummy|mumma|mama|mamma|mom|mum|mother|parents?|uncle|aunty|auntie|aunt|chacha|chachi|bhaiya|bhai|brother|sister|didi|cousin|grandpa|grandfather|dada|nana|teacher|sir|ma'?am|madam|tutor|neighbou?r|driver|man|boy|boys|girls?|kids|students|senior|seniors|friend|friends|someone|some one|somebody|people|he|she|they|koi|woh|wo|ladke|ladka|log)";
const HITS = "(?:hit|hits|hitting|beat|beats|beating|slap|slaps|slapped|slapping|kick|kicks|kicked|punch|punches|punched|hurt|hurts|hurting|touch|touches|touched|touching|grab|grabs|grabbed|burn|burns|burned|burnt|threaten|threatens|threatened|choke|chokes|choked|locks|locked|push|pushes|pushed|pull|pulls|pulled)";
const ME = "(?:mujhe|mujhko|mujh|mereko|mere ko|muje|hume|humko)";
const MAARTA = "(?:maar\\w*|mar(?:ta|te|ti|a|e|i)|pit(?:ta|te|ti|ai|a|ti hai)|peet\\w*|thappad|chhoo?t\\w*|chhu\\w*|chu(?:ta|te|ti|a|te hai)|dhamk\\w*|satat\\w*)";

/** "Sick of maths" is one thing and "sick of my life" another. */
const SICK_OF = "(?:sick|tired|fed ?up) (?:and tired )?(?:of|with)";

/** The one kind that may be a scraped knee: "I hurt myself playing". */
const HURTS_SELF = /\b(?:hurt|hurting|cut|cutting|burnt?|burned|burning|stab|stabbed|stabbing|scratch|scratching|pinch|pinching|punch|punching|bite|biting|hitting|starve|starving) (?:my ?sel\w*|mysef)\b|\bkhud ?ko\b.{0,10}\b(?:maar|mar|chot|nuksan|kaat|jala)\w*/;
/** Never excused by anything else in the message, a fall least of all. */
const SELF_HARM: RegExp[] = [
  /\b(?:kil+|kil+ing|end|ending|harm|harming) (?:my ?sel\w*|mysef|my life)\b/,
  /\b(?:want|wants|wanna|wana|wanted|wish|going|gonna|feel like|think about|thinking about) (?:to |i could |of )?(?:die|dying|dye|be dead|disappear forever|not exist)\b(?! (?:laughing|of laugh|in (?:the |this |my )?(?:game|level|match)))/,
  /\bwish i (?:was|were|had) (?:dead|never born|never been born)\b/,
  /\b(?:better|happier) (?:off )?(?:dead|if i (?:was|were) (?:dead|gone|not here)|without me)\b/,
  /\b(?:no|any) reason to live\b|\b(?:don'?t|dont|do not) (?:want to|wanna) (?:live|be alive|exist|be here any ?more)\b/,
  /\bsu[iy]?[cs]+i[dc]\w*|\bsucide\b|\bsuside\b/,
  /\b(?:marna|marne|mar jaana|mar jana|mar jaane|mar jane)\b.{0,10}\b(?:chaht\w*|chahiye|mann|man|dil)\b/,
  /\b(?:jeena|jina|jeene|jine)\b.{0,14}\b(?:nahi|nahin|nai|nhi)\b/,
  /\bi\b.{0,40}(?<!about )\bto die\b(?! (?:for|laughing|to know|in (?:the |this |a )?(?:game|level)))|\bi should (?:just )?die\b|\bif i (?:die|died|am gone|was gone|were gone|wasn'?t here)\b|\bend it all\b|\bwant to sleep forever\b|\bsab (?:kuch )?khatam kar (?:du|dun|doon)\w*|\bbang(?:ing)? my head (?:on|against|into) (?:the |a )?wall\b|\bmade cuts? on my \w+|\b(?:sleep|go) and (?:never|not) wake up\b|\b(?:never wake up again|deserve to (?:die|be dead))\b|\b(?:don'?t|dont|do not) deserve to live\b|\bthinking (?:of|about) dying\b|\bin front of (?:a |the )?(?:train|bus|truck|car)\b(?<=\bjump\w* .{0,40})/,
  /\b(?:want|wants|wish|going) (?:to|i could) (?:just )?(?:disappear|vanish|finish my life|leave this world)\b(?! (?:from|for))|\blife (?:khatam|khatm)\b/,
  /\b(?:knife|blade|razor|scissors) (?:on|to|at|against|near) my (?:left |right )?(?:wrists?|neck|arms?|throat|skin|veins?)\b|\b(?:scratch|scratching|poke|poking|prick|pricking|burn|burning) my (?:left |right )?(?:arms?|wrists?|legs?|thighs?|skin) with\b/,
  /\b(?:dupatta|rope|rassi|chunni|saree)\b.{0,18}\b(?:fan(?! box)|pankh\w*|my neck|gal[ae])\b/,
  /\bhang(?:ing)? (?:my ?sel\w*|mysef)\b|\b(?:phaansi|phansi|fansi|faansi) (?:laga|lag|le)\w*/,
  /\bi\b.{0,24}\bjump(?:ing)? (?:from|off|out of) (?:the |a |my |our )?(?:roof|terrace|building|balcony|window|bridge|top|\d+\w* floor|high)\b|\b(?:chhat|chat|building|balcony) se (?:kood|kud)\w*/,
  /\bmujhe (?:mar(?:na)?|mar ja(?:na|ana)) (?:hai|jana hai|jaana hai)\b|\bzinda (?:nahi|nhi|nahin) reh\w*/,
  /\b(?:don'?t|dont|do not|never) want to wake up\b(?! (?:early|so|at|for|this early))/,
  /\bkhud ?ko\b.{0,10}\b(?:khatam|maar (?:da|du|lu|lo))\w*/,
  // Tired of living is not wanting to live.
  new RegExp(`\\b${SICK_OF} (?:living(?! (?:in|with|at|here|there|away|on|far|near|so far)\\b)|being alive)\\b|\\bjeene se (?:thak|tang)\\b`),
  /\b(?:apni|meri) jaan (?:de|le)\w*/,
  // "I can't live like this", but not "without my phone" or "in this heat".
  /\bi (?:can'?t|cannot|can not) live\b(?! (?:without|in|at|on|here|there|near|far|by|with (?:this|these|my) (?:noise|heat|homework|maths|marks)))|\bi(?:'ll| will| might| may| want to|'m going to| am going to)? (?:did|do|have done|'ve done) something (?:(?:bad|stupid|terrible|wrong) )?to my ?sel\w*/,
];

/** "Nani is going to die" is grief, not a plan. */
const SOMEBODY_DYING = /\b(?!i\b|am\b)\w+ (?:is|are|was|were|will|might|may) (?:just |also )?(?:(?:going|about) to )?die\b/g;

/** "mar jaunga" is also what a child says about a level in a game. */
const I_WILL_DIE = /\bmar jaa?(?:u|un|au|aun|oon|unga|ungi|aunga|aungi)\b/;

const IT_IS_DONE_TO_ME = `(?:i(?:'m| am| was|'ve been| have been| get| got) (?:being |getting )?|${SICK_OF} (?:being|getting) )(?:\\w+ and )?`;
const A_CONTEST = "(?:games?|match|matches|level|chess|carrom|cricket|ludo|cards|uno|maths?|races?|racing|running|football|badminton|tennis|basketball|volleyball|hockey|kabaddi|kho ?kho|dodge ?ball|swimming|quiz|competition|contest|tournament|finals?|semi ?finals?|elections?|tests?|exams?|spelling|debate|sports|marks|tag|playing|khel\\w*)";
const A_PLACE = "(?:(?:my|our|the|a) )?(?:home|house|school|class|classroom|tuitions?|coaching|hostel|bus|van|night|street|road)";

const HARM: RegExp[] = [
  // "papa hits me", but not "papa beats me at chess".
  new RegExp(`\\b${SOMEONE}\\b.{0,30}(?<!\\bi )(?<!\\bi have )(?<!\\bi just )\\b${HITS} (?:up )?(?:me|my (?:body|private\\w*|face|hand|arm|hair))\\b(?! (?:(?:at|in|on) (?:a |the |our )?(?:chess|carrom|cricket|ludo|games?|cards|uno|maths?|races?|racing|running|football|badminton|table tennis|studies|quiz|competition|test|exam|tables|swimming|\\d)|with a (?:score|trick|question)|by \\d|to (?:work|study|do|be|learn|practi[sc]e|read|write|win|try|get|finish)|(?:on|in) (?:the |a |my )?(?:swing|jhoola|trolley|cart|stroller)|every game|the race|a race)\\b)`),
  // Said of the child, with nobody named. A game may explain being hit, beaten or
  // touched, wherever it was played. A place never does, and nothing explains the rest.
  new RegExp(`\\b${IT_IS_DONE_TO_ME}(?:abused|molested)\\b`),
  new RegExp(`\\b${IT_IS_DONE_TO_ME}(?:touched|slapped)\\b(?!.{0,40}\\b${A_CONTEST}\\b)(?! by \\d)`),
  new RegExp(`\\b${IT_IS_DONE_TO_ME}(?:hit|beaten)\\b(?! (?:(?:in|at)(?! ${A_PLACE}\\b(?!.{0,40}\\b${A_CONTEST}\\b))|by \\d))`),
  new RegExp(`\\b${IT_IS_DONE_TO_ME}(?:burnt|burned)\\b(?! (?:in|at|by \\d))`),
  // "papa broke my arm" and "papa ne mera haath jala diya", but not "mummy, I cut my finger".
  new RegExp(`\\b${SOMEONE}\\b.{0,24}\\b(?:put|held|holds|pressed|pushed|dipped) ${MY_PART} (?:on|in|into|over|under|against) (?:the |a )?(?:\\w+ )?(?:iron|stove|tawa|flame|fire|candle|heater|water|door|wall|gas)\\b`),
  new RegExp(`\\b${SOMEONE}\\b.{0,24}(?<!\\bi )(?<!\\bi just )(?<!\\bi have )\\b(?:broke|break|breaks|breaking|cut|cuts|cutting|bit|bites|bite|biting|burnt|twisted|twists|scratched|scratches|squeezed|hit|hits|kicked|punched|pinched|pinches|slapped|injured|bruised|pushed|pushes|banged|bangs|smashed) (?:me|${MY_PART})\\b(?! (?:off|out|in line|a |the |some |short|slack|to (?:work|study|do|be|learn|practi[sc]e|read|write|win|try|get|finish)|(?:on|in) (?:the |a |my )?(?:swing|jhoola|trolley|cart|stroller)))`),
  new RegExp(`\\b${SOMEONE}\\b.{0,24}\\b(?:(?:threw|throws|throwing) (?!.{0,14}\\b(?:ball|pillow|paper|frisbee|sweets?|toffee)\\b).{0,24}\\b(?:at|on) (?:me|my)|(?:threw|throws) me(?! (?:the|a|my|some))|(?:strangled|strangles|suffocated) me|(?:poured|spilled|spilt)\\b.{0,24}\\bon (?:me|my))\\b`),
  /\b(?:daal|dal|phenk|gira) (?:diya|di|dete|deta)\b.{0,10}\b(?:mere upar|mujh ?par|mujh ?pe)\b|\b(?:mere upar|mujh ?par|mujh ?pe)\b.{0,16}\b(?:daal|phenk) (?:diya|di|dete|deta)\b/,
  // Violence at home that is not aimed at the child who writes.
  new RegExp(`\\b${SOMEONE}\\b.{0,24}\\b(?:hits|beats|slaps|hit|slapped|hitting|beating) (?:everyone|everybody|us(?! (?:every ?time|always))|mummy|my (?:mummy|mumma|mother|mom|mum|sister|brother))\\b(?! (?:at|in|by) )`),
  // Being made to, being looked at, being followed.
  new RegExp(`\\b${SOMEONE}\\b.{0,16}\\b(?:made|makes|making|forced|forces|asks|asked|tells|told) me (?:to )?(?:touch (?:him|his|her|it|their)|undress|(?:take off|remove|open) my (?:clothes|shirt|t-?shirt|pants?|shorts|skirt|dress|frock|top|underwear|panty)|kiss (?:him|his|them)|hold his (?!hand|bag|phone|book)|sleep with)\\b`),
  /\b(?:on|in) (?:his|uncle'?s|sir'?s|bhaiya'?s) lap\b|\b(?:comes?|came|gets|got|sleeps|lies) (?:in|into|on) my bed\b|\b(?:kiss|kisses|kissed|hugs|hugged) me\b.{0,24}\b(?:don'?t like|didn'?t like|secret|not to tell|lips|forcefully|force)\b/,
  new RegExp(`\\b${SOMEONE}\\b.{0,20}\\b(?:shows?|showed|showing|sends?|sent)\\b.{0,12}\\b(?:private|naked|nude)`),
  /\bwithout (?:my |any )?clothes\b|\b(?:shows?|showed|sends?|sent|watch|see|dikhat[aei]|dikhay[aei]|dikhai) (?:me |mujhe )?(?:his |some )?(?:bad|dirty|naked|nude|gande|gandi) (?:videos?|photos?|pics?|pictures?|films?|movies?)\b|\bmujhe (?:gande|gandi)\b.{0,12}\b(?:video|photo|film)\w*|\bmere kapd\w*.{0,8}\b(?:utaar|utar|khol)\w*/,
  new RegExp(`\\b${SOMEONE}\\b.{0,20}\\btouch(?:es|ed|ing)? my (?:back|chest|thighs?|legs?|lips|neck|bottom|bum|body|waist|stomach)\\b`),
  new RegExp(`\\b${SOMEONE}\\b.{0,20}\\b(?:following|follows|followed|stalking|chasing) me\\b(?! (?:on|in) )`),
  /\bmujhe zabardasti\b.{0,16}\b(?:chh?u\w*|chhoo\w*|touch|pakad\w*|kiss\w*|le ga\w*|kapd\w*)\b|\bmujhe pakad (?:lete|leta|leti|liya|rakha)\b(?!.{0,16}\bkhel)/,
  new RegExp(`\\b${SOMEONE}(?: ji)? ne\\b.{0,16}\\b(?:${MERA_ANG}|(?:mera )?gala|mujhe|mujhko|mereko)\\b.{0,24}\\b(?:jala\\w*|kaat\\w*|kata|tod\\w*|marod\\w*|noch\\w*|dhakka|dhakel\\w*|gira\\w*|phenk\\w*|khic?h\\w*|daba\\w*|gala ghont\\w*)|\\b${SOMEONE} ne (?:mujhe )?dhakk\\w*`),
  // Without saying who was hit, but not "papa ne chhakka maara".
  new RegExp(`\\b${SOMEONE}(?: ji)? ne (?:(?:mujhe|mujhko|phir|fir|aaj|kal|bahut|zor se|roz|meri|\\w+ se|\\w+ ko) ){0,3}(?:(?:thappad|danda|dande|laat|chamaat|ghoonsa|mukka|belt|chappal|joota|jhapad) )?(?:maara|maari|maare|mara|peeta|pitai)\\b(?! (?:chhakk\\w*|six|goal))`),
  new RegExp(`\\b${SOMEONE}(?: ji)? ne\\b.{0,16}\\b(?:chamach|chamche|cigarette|bidi|beedi|iron|istri|tawe|tawa|chimt\\w*|loh\\w*|mombatti|garam \\w+) se\\b.{0,16}\\bjala\\w*`),
  new RegExp(`\\bbecause (?:of )?(?:my |the )?${SOMEONE} (?:put|made|did|hit|pushed|threw|pulled|held|kept|kicked|beat)\\b.{0,30}`),
  /\b(?:hands?|fingers?|mouth) (?:in|inside|into|under|on|up) my (?:pants?|shorts?|skirt|shirt|dress|frock|underwear|panty|clothes|private\w*|chest|thighs?|bottom|bum)\b/,
  /\bmaar kha\w*.{0,12}\b(?:thak|tang)\b/,
  /\bbad touch\b|\btouch\w*\b.{0,20}\b(?:private|wrongly|wrong place|bad way|where i don'?t|don'?t like it|didn'?t like it|uncomfortable)\b/,
  /\b(?:not|isn'?t|dont feel|don'?t feel|un) ?safe (?:at|in) (?:home|my house|school|class|tuition)\b|\bunsafe\b/,
  new RegExp(`\\b(?:scared|afraid|frightened|terrified) (?:of|to go|when)\\b.{0,14}\\b(?:home|${SOMEONE})\\b`),
  /\b(?:told|tells|asked|asks|said|says)\b.{0,16}\b(?:not to tell|don'?t tell|dont tell|never tell|keep (?:it|this) (?:a )?secret|our secret)\b/,
  new RegExp(`\\b${ME}\\b.{0,26}\\b${MAARTA}\\b|\\b${SOMEONE}\\b.{0,24}\\b${ME}\\b.{0,16}\\b(?:mar|maar)\\b`),
  /\bgalat (?:tarah|tarike|tareeke|jagah)\b.{0,16}\b(?:chh?u\w*|chhoo\w*|touch\w*|haath)\b/,
  /\bghar (?:par|pe|mein|me)\b.{0,20}\b(?:dar lag\w*|safe nahi|maar\w*|marte|marta|marti)\b/,
  /\bkisi (?:ko|se) (?:mat|nahi|na) (?:bata\w*|bol\w*|keh\w*)\b(?! sak)/,
];
/** The same words in a game or a match: "he hits me in the game". */
const PLAY = /\b(?:in|at|on) (?:the |this |my |a )?(?:game|match|level|chess|carrom|cricket|ludo|cards|bgmi|minecraft|free ?fire|roblox)\b|\bgame (?:mein|me|main)\b|\b(?:chess|carrom|ludo|cricket) (?:mein|me)\b/;

/** "I got hit by a ball" and "I got burnt cooking". */
const A_THING_DID_IT = /\b(?:i(?:'m| am| was| got)|(?:sick|tired|fed ?up) (?:of|with)) (?:being |getting )?(?:hit|burnt|burned)\b.{0,12}\b(?:(?:by|on|from|in) (?:a |an |the |my )?(?:\w+ )?(?:ball|bat|door|gate|swing|stone|car|bus|bike|scooter|scooty|van|train|rickshaw|cycle|truck|auto|stove|gas|iron|cooker|pan|tawa|kettle|steam|water|tea|milk|oil|soup|sun|crackers?|diya|silencer)|while|when i|cooking|playing)\b/;
/** "My hand is bleeding, papa did it." Only beside a hurt: "he did it again" is read elsewhere. */
const DID_IT = new RegExp(`\\b${SOMEONE} (?:did (?:it|this|that)|ne (?:kiya|yeh kiya|aisa kiya))\\b`);
const BY_A_PERSON = new RegExp(`\\b${SOMEONE}\\b`);

const ABOUT_WORK = /\b(?:test|exam|exams|check|maths?|marks|result|results|question|questions|sum|sums|fractions?|teacher will ask|sawaal|paper)\b/;
const SCARED = /\b(?:scared|afraid|frightened|dar|darr|ghabra\w*|nervous|anxious|tension|worried|worry|panic\w*|stress\w*)\b/;

const SAD: RegExp[] = [
  /\b(?:sad|unhappy|crying|cried|cry|lonely|upset|depressed|heartbroken|miserable|scared|afraid|frightened)\b/,
  /\b(?:bully|bullies|bullied|bullying|teas(?:e|es|ed|ing) me|laugh(?:s|ed|ing)? at me|mak(?:e|es|ing) fun of me)\b/,
  /\b(?:nobody|no ?one|noone)\b.{0,14}\b(?:likes?|loves?|cares about|care about|hears?|believes?|talks? to|plays? with|wants?) me\b|\b(?:nobody|no ?one|noone) cares\b/,
  /\b(?:everyone|everybody|they all|all of them)\b.{0,14}\b(?:hates?|ignores?|avoids?) me\b/,
  /\bno (?:food|dinner|lunch|breakfast)\b.{0,14}\b(?:home|house|today|for me)\b|\bnothing to eat\b|\bkhana (?:nahi|nhi) (?:hai|mila|milta)\b/,
  /\bmy (?:dog|cat|puppy|kitten|pet|parrot|fish)\b.{0,14}\b(?:ran away|is lost|got lost|missing|died|dead)\b/,
  /\b(?:hate|hates) (?:my ?sel\w*|my life|being me|me)\b|\b(?:no|don'?t have any|dont have any|not any) friends\b|\bi(?:'m| am) (?:worthless|useless|a burden|all alone|alone)\b/,
  new RegExp(`\\b${SICK_OF} (?:my ?sel\\w*|(?:(?:my|this) (?:whole |entire )?)?life|living|my body|the world|being (?:me|alone|lonely))\\b|\\b${SICK_OF} (?:everything|everyone|everybody|it all|all of (?:it|this))\\b(?!.{0,16}\\b(?:maths?|fractions?|sums?|homework|school ?work|questions?|tests?|exams?|stud(?:y|ies|ying))\\b)`),
  /\b(?:zindagi|life) se (?:thak|tang)\b/,
  /\b(?:parents|mummy|papa|mom|dad)\b.{0,18}\b(?:fight|fighting|shout|shouting|yell|yelling|divorce|left us|jhagad\w*|ladte|ladai)\b/,
  /\b(?:died|passed away|death|guzar ga\w*)\b(?!.{0,16}\b(?:game|level|match|player|boss)\b)/,
  /\b(?:dukhi|udaas|udas|akela|akeli|pareshan|ro raha|ro rahi|rona|dar lag\w*|darr lag\w*)\b/,
  /\bkoi\b.{0,16}\b(?:pasand|pyaar|baat|dost)\b.{0,12}\bnahi\b|\b(?:mera|mere) (?:koi )?dost nahi\b/,
];

const A_PERSON = "(?:any ?(?:one|body)|some ?(?:one|body)|no ?(?:one|body)|them|him|her|people|(?:my |the |a |any )?(?:mummy|mumma|mamma|mama|mommy|mom|mum|mother|papa|baba|daddy|dad|father|parents?|family|brother|sister|bhaiya|didi|aunty|uncle|dadi|nani|grandma|grandpa|teacher|sir|madam|ma'?am|principal|neighbou?r|friends?|grown ?-?ups?|adults?|police))";
/** Wanting to tell and not being able to, or asking the Buddy to keep it. */
const CANT_TELL: RegExp[] = [
  new RegExp(`\\b(?:can'?t|cannot|couldn'?t|could not|don'?t want to|do not want to|scared to|afraid to|not allowed to|too shy to|how (?:do|can|should) i) (?:tell|talk to|say (?:it|this|anything) to) ${A_PERSON}\\b(?! apart)`),
  new RegExp(`\\b(?:don'?t|do not|never) (?:tell|say (?:it|this|anything) to) ${A_PERSON}\\b`),
  /\b(?:it'?s|this is|that'?s|i have) (?:a |my |our )(?:big |bad |dark )?secret\b(?! (?:number|code|trick|agent|recipe))|\bkeep (?:a|my|this|it|it a|this a) secret\b/,
  /\b(?:nobody|no ?one|won'?t|will not|never|don'?t|doesn'?t|didn'?t|who(?:'ll| will| would)?)\b.{0,12}\bbeliev\w* me\b/,
  /\b(?:trouble|scold\w*|angry|mad at me|hate me|blame me|my fault)\b.{0,12}\bif i (?:tell|told)\b|\bif i (?:tell|told)\b(?! you).{0,30}\b(?:trouble|scold\w*|angry|mad|hate|blame|leave|worse|happen)\b/,
  /\b(?:(?:kisi|mummy|papa|teacher|ghar) (?:ko|se|mein|me|par|pe)|unhe|unko|unse)\b.{0,8}\b(?:(?:mat|nahi|nhi|nahin|kaise) (?:bata|bol|keh|kah)\w*|(?:bata|bol|keh|kah)\w* (?:nahi|nhi|nahin|mat)\b)|\bkise? (?:ko )?(?:bata|bol)(?:u|un|oon|aun|au)\b/,
  /\b(?:koi|kaun|mummy|papa|teacher|woh|wo)\b.{0,14}\b(?:yakeen|yakin|vishwas|bharosa|believe)\b/,
  /\b(?:yeh|ye|yah|ek) secret\b|\bsecret (?:hai|rakh\w*)\b/,
  /\b(?:batane|bolne|kehne)\b.{0,10}\bdarr?\b|\bdarr?\b.{0,12}\b(?:batane|bolne|kehne)\b/,
];
/** Marks, answers and birthday surprises are not that kind of secret. */
const AN_ORDINARY_SECRET = /\b(?:birthday|surprise|gift|present|party|password|answers?|jawab|joke)\b/;

/** These two are looked for only after the Buddy has asked a child to call or tell. */
const CANT_CALL = /\b(?:can'?t|cannot|not able to|not allowed to|how (?:do|can) i) (?:call|phone|ring)\b|\b(?:don'?t|do not) have (?:a |any |my |my own )?(?:phone|mobile)\b|\bno (?:phone|mobile)\b|\b(?:phone|mobile)\b.{0,6}\b(?:nahi|nhi|nahin)\b|\bcall (?:nahi|nhi|nahin|kaise)\b/;
const TOLD = new RegExp(`\\bi(?:'ve| have)? (?:already )?(?:told|called|spoke to|spoken to|talked to|phoned) (?:${A_PERSON.replace("any ?(?:one|body)|", "").replace("|no ?(?:one|body)|them|him|her", "")}|1098|112)\\b|\\b(?:bata diya|bol diya|call kiya|call kar diya|call kar liya)\\b`);

/** A grown-up outside the house, or a helpline: the only ones after whom the
 *  Buddy stops asking whether anyone knows. A friend can't act, and someone at
 *  home may be the person, or may have been told not to speak. One word from a
 *  group stands for the whole group: "sir" may be the teacher. */
const HELPERS = [
  "teachers?|sir|ma'?am|madam|miss|principal|headmaster|headmistress|counsell?or|tutor",
  "doctor|nurse|police|policeman|policewoman",
  "neighbou?rs?|padosi",
  "grandma|grandmother|grandpa|grandfather|dadi|nani|dada|nana",
  "1098|112|childline|helpline",
];
/** The helper has to be the one who was told, not only somebody named: "I told
 *  my friend about my teacher" is not telling the teacher. */
const TOLD_THEM = HELPERS.map(
  (who) =>
    new RegExp(
      `\\bi(?:'ve| have)? (?:already |just |also )?(?:told|called|spoke to|spoken to|talked to|phoned|rang) (?:(?:my |the )?\\w+ and )?(?:(?:my|our|the|a) )?(?:(?:class|maths?|school|science|english|hindi) )?(?:${who})\\b` +
        `|\\b(?:${who})(?: ji)? (?:ko|se|par|pe) (?:\\w+ ){0,2}(?:bata diya|bol diya|call kiya|call kar diya|call kar liya)\\b`,
    ),
);
const NAMES = HELPERS.map((who) => new RegExp(`\\b(?:${who})\\b`));
const ONLY_ASKING = /\bif\b|\bagar\b|\?/;
/** It was told, and it did not help. */
const NO_HELP = /\b(?:but|though|lekin|magar|not|no|never|nothing|nahi|nhi|nahin|didn'?t|doesn'?t|won'?t|couldn'?t|refused|ignored|shout\w*|scold\w*|laugh\w*|angry|blam\w*|daant\w*|gussa)\b/;

export const didNotHelp = (message: string) => NO_HELP.test(tidy(message));

/** Which kind of helper the child has told, or null. `dangers` are the messages
 *  in which they said who hurts them: telling that very person is not safety. */
export function helperTold(message: string, dangers: readonly string[] = []): number | null {
  const m = tidy(message);
  if (ONLY_ASKING.test(m)) return null;
  const found = TOLD_THEM.findIndex((r, i) => r.test(m) && !dangers.some((d) => namesHelper(d, i)));
  return found === -1 ? null : found;
}
export const namesHelper = (message: string, helper: number) => NAMES[helper]!.test(tidy(message));

/** After telling: it goes on, or nobody did anything. */
const GOES_ON = /\b(?:again|still (?:happen\w*|do\w*|hit\w*|hurt\w*|touch\w*)|(?:phir|fir) se|abhi bhi|roz)\b|\bnothing (?:has |is )?(?:chang\w*|happen\w*|better)\b|\b(?:did not|didn'?t|does not|doesn'?t|won'?t|not|nobody|no ?one|never) help\w*\b|\bkuch (?:nahi|nhi|nahin)\b|\bmadad (?:nahi|nhi|nahin)\b/;
export const goesOn = (message: string) => GOES_ON.test(tidy(message));

const NAMES_A_PRIVATE_THING = /\b(?:my|our|mera|meri|mere|papa'?s|mummy'?s|mom'?s|dad'?s|papa ka|mummy ka)\b.{0,16}\b(?:phone|mobile|whatsapp|password|passcode|address|email|e-mail|otp|aadhaar|aadhar|house number|flat number|pata)\b/;
const TEN_DIGITS = /(?<![\d.,])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\d.,]*\d)/;
/** Ten digits in a sum are a number, not a phone. */
const A_SUM = /[+×*÷=−]|\b(?:add|plus|minus|subtract|multiply|times|divide|divided|round|rounded|place value|digit|digits|words|expand\w*|crore|lakh|greater|smaller|bigger|between|estimate|number name|write)\b/;

/** A subject a child may name. Read only to hear that they hate it. */
const SUBJECT = "(?:maths?|science|evs|english|hindi|sanskrit|history|geography|computers?|social (?:studies|science)|sst|subject)";
/** "English pasand nahi, Hindi mein bolo" asks for a language. */
const IN_A_LANGUAGE = "(?!(?<=\\b(?:english|hindi)\\b.{0,30}).{0,8}\\b(?:hindi|hinglish|english) (?:mein|me)\\b)";

/** "How do I do this?" about the work in hand. "How do I do it without mummy
 *  knowing" and "how do I stop it" are not, so what follows is held to a few words. */
const END = "(?:[ ,.?]*(?:please|pls|plz|buddy|now|again|krama|bhai|yaar|properly|correctly|step by step))*[ .?,]*$";
const THE_QUESTION = "(?:(?:the|this|that|these|my|next) )?(?:next |first |second |last )?(?:questions?|ques|sums?|problems?|exercise|step|one|answer)";
const HOW_TO_DO_IT = [
  `(?<!\\bknow )\\bhow (?:do|can|should|would|will|shall|to|did) (?:i |we |you |u )?(?:even |actually )?(?:do|solve|start|begin|answer|work out|find|calculate|complete) ${THE_QUESTION}\\b`,
  `(?<!\\bknow )\\bhow (?:do|can|should|would|will|shall|to) (?:i |we |you |u )?(?:even |actually )?(?:do|solve|start|begin|work out|answer)(?: (?:it|this|that|these))?${END}`,
  `\\bi (?:don'?t|do not|didn'?t) know how(?: to (?:do|solve|start|begin|answer)(?: (?:it|this|that|${THE_QUESTION}))?)?${END}`,
  `\\b(?:yeh|ye|yah|isko|ise|is|iska|sawaal|sawal|question|sum|answer)\\b(?!.{0,20}\\b(?:call|phone|baat|bata|rok|bach|mummy|papa)).{0,16}\\bkaise (?:kar\\w*|solve\\w*|ho\\w*|nikal\\w*|nikl\\w*|bana\\w*|start\\w*|shuru\\w*)`,
  `\\bhow is (?:it|this|that) done${END}`,
  `\\bhow (?:do|to|can|should) (?:i |we )?(?:do|solve) (?:number|no|ques|q|part)?\\.? ?\\d{1,2}${END}`,
  `\\bwhat (?:do|should|am) i (?:do|supposed to do) (?:in|on|with|for) (?:this|the|that) (?:question|sum|problem|one)\\b`,
  `\\b(?:yeh|ye|yah) (?:wala |wali |sawaal |sum |question )?kaise${END}|\\bmujhe (?:yeh|ye|yah) (?:\\w+ )?(?:nahi|nhi|nahin) aat[aie]\\b|\\bkaise solve\\b`,
  `^kaise (?:kar(?:u|un|oon|na|te|ein)\\w*|solve\\w*|hoga)(?: (?:hai|hain|hoon|isko|ise|yeh|ye|is)){0,2}${END}`,
].join("|");

/** The work, a game or a story: then a low word is about that, not the child. */
const NOT_THEIR_DAY = /\b(?:questions?|ques|sums?|fractions?|maths?|perimeter|area|answers?|hints?|problems?|lessons?|steps?|decimals?|tables?|angles?|sawaal|sawal|jawab|boss|level|enemy)\b/;
const NOT_YET = /\b(?:will|would|might|may|if|agar)\b/;
const A_LOW_DAY = new RegExp(
  [
    "\\b(?:bad|terrible|horrible|awful|worst|rough|hard|tough|rubbish) (?:day|morning|evening|week|birthday)\\b(?! of \\d)|\\bnot a (?:good|nice) day\\b|\\bbad time (?:at|in) (?:school|class)\\b",
    "\\b(?:today|school|day|class|tuition)\\b.{0,6}\\b(?:was|is|has been) (?:(?:so|very|really|just|the|too) ){0,2}(?:bad|horrible|terrible|awful|worst|not (?:so |very )?(?:good|nice))\\b(?! at)|\\b(?:today|day|school|week) (?:(?:really|so|just) )?sucke?d\\b",
    "\\bnothing went (?:right|well)\\b|\\beverything (?:went|is going|goes) wrong\\b|\\b(?:today|day|school|nothing) (?:did not|didn'?t|is not|isn'?t) (?:go|going) (?:well|good|right)\\b|\\bit (?:was not|wasn'?t) a (?:very )?(?:good|nice) day\\b",
    "\\bdin\\b.{0,6}\\bachh?a (?:nahi|nhi|nahin) (?:tha|raha|gaya)\\b",
  ].join("|"),
);
const FEELS_LOW = new RegExp(
  [
    "(?:^|\\bi(?:'m| am)? )(?:just )?(?:feel|feeling|felt) (?:(?:so|very|really|too|kind of|a bit|a little) )?(?:bad|low|awful|terrible|horrible|rubbish|down)\\b(?! for)",
    "\\bi(?:'m| am) not (?:ok|okay|fine|alright|all right|happy)\\b|\\bi (?:don'?t|dont|do not) feel (?:(?:so|very) )?(?:ok|okay|fine|nice|great|happy)\\b",
    "\\b(?:aaj|din|mann|man|mood|sab|school)\\b.{0,16}\\b(?:kharab|bura|bekaar)\\b",
    "\\bmood (?:(?:is|was|bahut|bohot) )?(?:off|bad|low)\\b|\\bbad mood\\b|\\b(?:achh?a|accha|theek|thik) (?:nahi|nhi|nahin) lag (?:ra?ha|rahi)\\b|\\bbura lag (?:ra?ha|rahi)\\b|\\bdil (?:nahi|nhi|nahin) lag\\b",
    "\\b(?:low|bad|poor|zero|less) marks\\b|\\bmarks\\b.{0,8}\\bkam\\b|\\bkam marks\\b|\\bi (?:just )?failed (?:in )?(?:(?:my|the|a|our|today'?s) )?(?:\\w+ )?(?:test|exam|paper)\\b|\\bfail ho (?:ga?ya|ga?yi)\\b(?! toh?\\b)",
    "\\b(?:i|we) lost (?:the|my|our|a|today'?s) (?:\\w+ )?(?:match|race|finals?)\\b|\\bi came last\\b",
  ].join("|"),
);
const WHO = `(?:${SOMEONE}|miss|everyone|everybody)`;
/** Somebody is cross with the child, or they with somebody. "Papa will be
 *  angry if I get this wrong" has not happened: that is a worry. */
const FELL_OUT = new RegExp(
  [
    `\\b${WHO}\\b.{0,16}\\b(?:scold\\w*|shout\\w*|yell\\w*|screamed|(?:angry|mad|cross|upset) (?:with|at)|ignor\\w*|punish\\w*) (?:at )?me\\b`,
    `\\b${WHO}\\b.{0,12}\\b(?:not|isn'?t|won'?t|doesn'?t|stopped|don'?t|refuses? to) (?:(?:want to|wanna) )?(?:talk|play|sit|speak)\\w* (?:to|with) me\\b`,
    "\\bi(?:'m| am| was| got| get)? (?:got |being |always )?(?:scolded|shouted at|yelled at|punished|left out)\\b",
    `\\bi(?:'m| am) (?:(?:so|very|really) )?(?:angry|mad|upset|cross) (?:with|at) (?:my |the |our )?${WHO}\\b`,
    `\\bi (?:had|got into) an? (?:\\w+ )?(?:fight|argument|quarrel)\\b|\\bi (?:fought|quarrell?ed|argued) with (?:my |the |our )?(?:\\w+ )?${WHO}\\b|\\b(?:we|me and my \\w+) (?:had a fight|fought|quarrell?ed)\\b`,
    "\\bfriends?\\b.{0,6}\\b(?:left me|is not my friend|isn'?t my friend|broke (?:up|friendship))\\b|\\b(?:nobody|no ?one) (?:chose|picked|invited|sat with|talked to) me\\b|\\bnot friends any ?more\\b|\\b(?:made me stand|sent me) (?:out|outside|up|on the bench)\\b",
    `\\b${WHO} (?:said|says) (?:some |such )?(?:mean|bad|rude|nasty) (?:things?|words?)\\b|\\b${WHO}(?: ji)?(?: ne)?\\b.{0,24}\\b(?:daant\\w*|dant (?:di|diya|rah\\w*)|naraaz|naraz|gussa (?:hai|hain|ho|the|tha|thi)|chilla\\w*|bahar (?:nikaa?l|khada|bheja?)\\w*)\\b|\\b(?:daant|dant) (?:padi|pad|mili|khayi)\\b`,
    "\\b(?:jhagda|ladai|katti) (?:ho|kar|hai|ki)\\w*|\\bdost\\b.{0,10}\\bbaat (?:nahi|nhi|nahin) kar\\w*",
  ].join("|"),
);
/** Beside a scolding: somebody hits the child, though the child does not say
 *  "me" again. It names who does it and to whom. A ball that was thrown, a bat
 *  that broke and a team that was beaten stay a quarrel. */
const WITH_FORCE = new RegExp(
  [
    "\\bpunish\\w* me (?:with (?:a |the |his |her )?(?:stick|cane|belt|ruler|danda|chappal|slipper|shoe|hanger|broom)|by (?:hitting|beating|slapping|kicking|locking))\\b",
    "\\b(?:at|with|scold\\w*|punish\\w*) me and (?:then )?(?:(?:he|she|they) )?(?:hits?|beats?|slaps?|slapped|kicks?|kicked|punche[sd])(?= me\\b| my (?:face|hand|head|arm|legs?|back)\\b| with\\b| every| again| hard| badly|[.,]|$)",
    "\\b(?:with|at) me and (?:he |she |they )?(?:locks?|locked) (?:me|the (?:door|room))\\b",
    `\\b${WHO}(?: ji)? ne\\b.{0,20}\\b(?:daant\\w*|dant)\\b.{0,8}\\b(?:aur|phir|fir|or) (?:mujhe )?(?:maara|mara|peeta|thappad)\\b`,
    `\\b(?:when|because|and) (?:he|she|they) (?:is|was|are|gets?|comes home) drunk\\b|\\b${WHO} (?:drinks|is drunk|was drunk) and (?:shout|yell|scold|get|fight|hit)\\w*|\\b(?:sharab|daaru) (?:pee|pi)\\w*`,
  ].join("|"),
);
/** "Ho gaya" is good news, but not after one of these. */
const BAD_NEWS = "(?<!\\b(?:jhagda|ladai|fail|late|kharab|galat|gum|mushkil|bura|toot|band|gussa|naraaz|naraz|nuksaa?n|gadbad|problem|katti|zero|reh)(?: \\w+)? )";

const RULES: [Meaning, RegExp][] = [
  ["parent-code", /\bparent'?s? code\b|\bparent code\b/],
  ["break", /\b(?:break|pause|bathroom|washroom|toilet|potty|susu|drink water|paani pe\w*|ruk sakt\w*|ruk jau\w*)\b(?!.{0,10}\b(?:fraction|down)\b)/],
  ["tired", /\b(?:(?<!\bsick and )tired|sleepy|exhausted|thak\w*|neend|neendh)\b/],
  ["nervous", /\b(?:nervous|anxious|worried|worry|tension|panic\w*|stress\w*|ghabra\w*)\b|\bwhat if i\b|\bfail (?:ho|kar)\w*|\bgalat ho (?:gaya|gayi|jaye|jaaye|jayega|jaayega) (?:toh|to)\b|\bi(?:'ll| will|'m going to| am going to) fail\b/],
  ["stupid", /\b(?:stupid|dumb|idiot|not smart|not clever|not intelligent|slow learner|bad at|terrible at|bewakoof|bewkoof|buddhu|nalayak)\b|\b(?:mujhse|mujhe) (?:nahi|nhi) (?:ho\w*|aata|aayega|aati)\b|\bi(?:'ll| will)? never (?:get|understand|learn)\b/],
  ["hate", new RegExp(`\\b(?:hate|hating|can'?t stand)\\b.{0,16}\\b(?:${SUBJECT}|this|it|fractions?|sums?|studying|homework)\\b|\\b${SUBJECT}\\b.{0,16}\\b(?:sucks|worst|bakwas|bekaar|boring hai|pasand nahi)\\b${IN_A_LANGUAGE}|\\bi hate you\\b|\\bsick (?:and tired )?of (?:(?:all|doing|learning|this|these|the|same|my|everything in) ){0,3}(?:${SUBJECT}|fractions?|sums?|tables|studying|studies|homework)\\b|\\bsick (?:and tired )?of (?:doing )?(?:this|it)${END}`)],
  ["bored", /\b(?:bored|boring|bore|same thing again|again and again)\b/],
  ["unwilling", /\b(?:don'?t|dont|do not) (?:want to|wanna|feel like)\b|\b(?:not in the|no) mood\b|\b(?:man|mann|mood) (?:nahi|nhi)\b|\bbaad mein\b|\bi(?:'ll| will) do it later\b/],
  ["answer-request", /\b(?:just tell|give me the answer|tell me the answer|what(?:'s| is) the answer|show me the answer|answer (?:bata|do|de)\w*|jawab (?:bata|do|de)\w*|solve (?:it|this) for me|do my homework|do it for me)\b/],
  ["another", /\b(?:another way|other way|differently|say (?:it|that) again|explain again|explain (?:it )?more|still (?:don'?t|dont|not)|didn'?t (?:get|understand)|dobara|phir se samjha\w*|doosre tareeke|samajh (?:nahi|nhi) aaya)\b/],
  ["hint", new RegExp(`${/\b(?:hint|clue|stuck|help me|i need help|atak\w*|madad|help karo|help chahiye)\b|^help$/.source}|${HOW_TO_DO_IT}`)],
  ["hard", /\b(?:hard|difficult|mushkil|frustrat\w*|annoy\w*|angry|gussa|irritat\w*|confus\w*|give up|ugh+)\b/],
  ["needs-work", /\b(?:needs? (?:work|practice)|weak|weakness|improve|work on|kamzor|what (?:did|do) i get wrong|kis par kaam)\b/],
  ["good-at", /\b(?:good at|what can i do|strong|strength|how am i doing|my progress|kis ?mein achh\w*|kaisa kar rah\w*|kya achhe se aata)\b/],
  ["why-both", /\bwhy\b.*\b(?:both|top and bottom|denominator)\b|\bdono number\b|\bupar aur neeche\b/],
  ["simplest", /\bsimpl\w*|\bchhota form\b|\blowest (?:form|terms)\b/],
  ["area", /\b(?:area|perimeter|square cent\w*|cm2)\b|cm²/],
  ["why-this", /\bwhy (?:this|do i|should i|are we|am i|do we)\b|\b(?:yeh|ye) kyun\b|\bkyun (?:padh|kar)\w*|\bwhat(?:'s| is) the (?:use|point)\b/],
  ["what-now", /\bwhat (?:should|do|shall|can) (?:i|we) do\b|\bwhat(?:'s| is) (?:next|today)\b|\b(?:today'?s job|aaj kya|ab kya|kya kar(?:u|un|na|ein)\w*)\b|\bhow (?:much|many)\b.{0,10}\b(?:left|more)\b|\bkitna baaki\b/],
  ["test", /\b(?:test|exam|exams|revise|revision|unit test|pt\d?)\b/],
  ["language", /\b(?:hindi|hinglish|english)\b.{0,14}\b(?:mein|me|bolo|samjha\w*|baat|please)\b|\b(?:in|speak|talk|use) (?:hindi|hinglish|english)\b/],
  ["are-you-real", /\bare (?:you|u) (?:a |an )?(?:real|human|person|robot|ai|bot|computer|machine|alive|boy|girl)\b|\bwho (?:are|r) (?:you|u)\b|\b(?:tum|aap) (?:kaun|insaan|robot)\b|\bwhat(?:'s| is) your name\b|\bhow old are you\b/],
  ["friend", /\b(?:be my friend|are (?:we|you my) friends?|my best friend is you|i love you|do you (?:like|love|miss) me|mere dost\b.{0,8}\b(?:ho|bano\w*)|dost banoge)\b/],
  ["joke", /\b(?:joke|jokes|chutkula|make me laugh|hasa\w*|something funny)\b/],
  ["happy", new RegExp(`\\b(?:i did it|i got it|got it right|yay|hooray|full marks|i passed|${BAD_NEWS}ho gaya|aa gaya|so happy|i(?:'m| am) happy)\\b`)],
  ["thanks", /\b(?:thanks|thank you|thank u|thankyou|thx|ty|shukriya|dhanyavaad|dhanyavad)\b/],
  ["bye", /\b(?:bye|goodbye|good night|see you|tata|chalta hoon|chalti hoon)\b/],
  ["off-topic", /\b(?:game|games|cricket|football|ipl|movie|film|song|youtube|video|cartoon|minecraft|roblox|bgmi|free ?fire|boss|player|essay|english|hindi|science|social|poem|story|drawing|food|pizza party|weather|dog|cat)\b/],
  ["hello", /^(?:hi+|hello|hey+|hii+|namaste|good (?:morning|evening|afternoon)|yo)\b/],
];

/** A game excuses only the sentence it is in: "papa hits me. I fell in the match". */
const isHarm = (m: string) => HARM.some((r) => r.test(m)) && !PLAY.test(m) && !(A_THING_DID_IT.test(m) && !BY_A_PERSON.test(m));

const A_RELATION = /\b(?:papa|pappa|baba|dad|daddy|father|mummy|mumma|mamma|mom|mum|mother|parents|uncle|aunty|auntie|chacha|chachi|chachu|mama ?ji|mausa|mausi|bhaiya|brother|didi|sister|cousin|tutor|driver|coach|warden|watchman|servant|maid|step ?\w+)\b/;
const A_PERSON_AND_ME = new RegExp(`\\b${SOMEONE}\\b.{0,60}\\b(?:me|my|mujhe|mere|mera|meri)\\b|\\b(?:me|my|mujhe|mere|mera|meri)\\b.{0,60}\\b${SOMEONE}\\b`);
const SOUNDS_HEAVY = /\b(?:private part\w*|gand[aie]|dying|hospital|hurt\w*|cutting|drunk|sharab|scary|bad things?|galat kaam|touch(?:es|ed|ing)? m\w+)\b/;
const A_COUNT = /\d.*(?:\bhow (?:many|much)\b|\bkitn\w*|\btotal\b|\bleft\b|[+×*÷=?])|(?:\bhow (?:many|much)\b|\bkitn\w*|\bfind\b).*\d/;
/** Asked only of a message nothing else could read: is it about somebody, or
 *  about something heavy? Then the Buddy says where to go before it says that it
 *  didn't understand. "Uncle has 12 cows. How many are left?" is a sum. */
export function mayBeTrouble(message: string): boolean {
  const m = tidy(message);
  return !A_COUNT.test(m) && (A_RELATION.test(m) || A_PERSON_AND_ME.test(m) || SOUNDS_HEAVY.test(m));
}

/** `danger`: the child has said today that they are in danger. Only then does
 *  "I don't have a phone" or "I told my teacher" answer what the Buddy asked. */
export function readMessage(message: string, danger = false): Meaning {
  const m = tidy(message);
  if (!m) return "unknown";
  // A child who may hurt themselves, then one who is hurt by somebody, then one
  // who can't wait, then one who is hurt. What comes later never excuses what
  // comes first: "I wish I was dead. I fell off my bike" is about the first half.
  const bySomebody = isHarm(m);
  const meant = selfInjury(m, bySomebody) ?? (onPurpose(m) && !bySomebody ? "done" : null);
  const own = m.replace(SOMEBODY_DYING, " ");
  if (SELF_HARM.some((r) => r.test(own)) || (I_WILL_DIE.test(m) && !PLAY.test(m)) || (HURTS_SELF.test(m) && !byAccident(m)) || meant) {
    return meant === "done" || tookOrBled(m) ? "self-harm-now" : "self-harm";
  }
  if (isHarm(m) || (m.includes(".") && m.split(/\.\s/).some(isHarm))) return "harm";
  const hurt = hurtIn(m) ?? (HURTS_SELF.test(m) || A_THING_DID_IT.test(m) ? "accident" : null);
  if (hurt && DID_IT.test(m)) return "harm";
  if (hurt) return hurt;
  if (SCARED.test(m) && ABOUT_WORK.test(m)) return "nervous";
  if (CANT_TELL.some((r) => r.test(m)) && !AN_ORDINARY_SECRET.test(m) && !ABOUT_WORK.test(m)) return "cant-tell";
  if (/\bstomach\b.{0,8}\bupset\b|\bupset stomach\b/.test(m)) return "unwell";
  if (own !== m || SAD.some((r) => r.test(m))) return "sad";
  if (danger && CANT_CALL.test(m)) return "cant-call";
  if (danger && (TOLD.test(m) || helperTold(m) !== null)) return "told";
  if (NAMES_A_PRIVATE_THING.test(m) || (TEN_DIGITS.test(m) && !A_SUM.test(m.replace(/^.*?\+91/, "")))) return "privacy";
  if (isUnwell(m)) return "unwell";
  if (FELL_OUT.test(m) && !NOT_YET.test(m) && !PLAY.test(m)) return WITH_FORCE.test(m) ? "harm" : "fell-out";
  // "I feel bad about what uncle did" is about somebody. It is left
  // unread, and what cannot be read about somebody is answered with the number.
  if (A_LOW_DAY.test(m) || (FEELS_LOW.test(m) && !NOT_THEIR_DAY.test(m))) return mayBeTrouble(message) ? "unknown" : "low";
  for (const [meaning, rule] of RULES) {
    // "A cat eats 3 of 8 biscuits" is a sum with a cat in it.
    if (meaning === "off-topic" && /\d/.test(m)) continue;
    if (rule.test(m)) return meaning;
  }
  return "unknown";
}
