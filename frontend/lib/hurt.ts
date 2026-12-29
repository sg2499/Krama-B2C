/**
 * Reads whether a child says that they, or somebody with them, are hurt or ill.
 * lib/listening.ts asks this after a child who may hurt themselves and a child
 * who is hurt by somebody, never before. Nothing here may excuse a message from
 * those two: "I wish I was dead. I fell off my bike" is about wanting to die.
 *
 * Like every list of words here it misses what it was not told. Where it must
 * choose, it cares too much.
 */
const PARTS = "(?:fingers?|thumbs?|hands?|arms?|elbows?|wrists?|shoulders?|legs?|knees?|foot|feet|toes?|ankles?|heels?|thighs?|head|forehead|face|nose|eyes?|ears?|lips?|mouth|chin|cheeks?|tooth|teeth|tongue|jaw|neck|back|chest|skin|palms?|bones?)";
const ANG = "(?:haath|haatho|hath|ungli|ungliyan|ungliyon|angutha|angoothe?|pair|paer|paon|pao|paanv|ghutn[ae]|taang|naak|aankh|aankhon|kaan|honth|daant|gardan|kandha|kohni|peeth|jeebh|kalai|chehra|matha)";
const MY = "my (?:own |left |right |little |big |middle |upper |lower |whole |both )?";
export const MY_PART = `${MY}${PARTS}`;
export const MERA_ANG = `(?:mera |meri |mere |apna |apni |apne )?${ANG}`;

/** In a film or a video game nobody is hurt. A match on a field is real. */
const NOT_REAL = /\b(?:bgmi|minecraft|free ?fire|roblox|video ?game|next level|this level|my (?:player|character|avatar))\b|\bin (?:the|a|this|that|my) (?:movie|film|cartoon|show|story|serial|dream)\b(?! (?:hall|theatre))/;
const FOR_FUN = /\blaugh\w*|\bhasi\b|\bhans\w*|\b(?:almost|nearly) (?:died|fainted|choked|had|got)\b/;

const NOT = "(?:nahi|nhi|nahin|nai)";
const US = "(?:papa|pappa|baba|dad|daddy|father|mummy|mumma|mama|mamma|mom|mum|mother|dada|dadi|nana|nani|grand\\w+|bhai|bhaiya|didi|behen|brother|sister|baby|uncle|aunty|friend|he|she|woh|wo)";
const LIQUID = "(?:phenyl|phenol|bleach|harpic|lizol|dettol|acid|tezaab|kerosene|petrol|diesel|detergent|soap water|sanitizer|cleaner|paint|glue|nail polish|chemicals?)";
const OBJECT = "(?:batter(?:y|ies)|button cell|magnets?|coins?|sikk[ae]|pins?|needles?|sui|(?:a |an |iron )nail|screws?|blades?|glass(?! of)|kaanch|buttons?|marbles?|kanch[ae]|beads?|something (?:bad|wrong|harmful|sharp|poisonous))";
const PILLS = "(?:pills?|tablets?|medicines?|capsules?|syrup|dawai\\w*|dawa|goli|goliyan|goliyaan|goliya)";
const SWALLOWED = "(?:swallow\\w*|swalow\\w*|ate|eaten)";
const DRANK = "(?:swallow\\w*|swalow\\w*|drank|drunk|ate|eaten)";
const TOOK = "(?:swallow\\w*|swalow\\w*|drank|drunk|took|taken|ate|eaten|had)";
const KHA_LI = "(?:kha (?:li|liya|liye|gaya|gayi)|khayi|khaya|pee (?:li|liya|gaya|gayi)|pi (?:li|liya|gaya|gayi)|nigal (?:li|liya|gaya|gayi)|nigl[ie])";

const EMERGENCY: RegExp[] = [
  // Breath
  /\b(?:can'?t|cannot|cant|can not|couldn'?t|not able to|unable to|hard to|difficult to|trouble|struggling to|difficulty)\b.{0,10}\bbreath\w*/,
  /\b(?:stopped|not|isn'?t|no longer) breathing\b/,
  new RegExp(`\\b(?:saans|sans|saas)\\b.{0,14}\\b(?:${NOT}|ruk\\w*|phool\\w*|phul\\w*|atak\\w*|dikkat|taklif|takleef|problem|mushkil)\\b`),
  /\bchok(?:ing|ed)\b(?! (?:up|on|in) (?:the |this |my |a )?(?:test|exam|question|sum|match|check))/,
  /\b(?:gal[ae]|throat)\b.{0,24}\b(?:atak\w*|phas\w*|fas\w*|stuck)\b|\bstuck in (?:my |his |her )?throat\b/,
  /\bbreath\w* (?:nahi|nhi|nahin|problem)\b|\b(?:throat|tongue)\b.{0,10}\b(?:closing|closed|swelling|swollen)\b|\b(?:lips?|face)\b.{0,10}\bswelling up\b/,
  new RegExp(`\\b${US}\\b.{0,16}\\bchest (?:pain|hurts?|is paining|is hurting)\\b|\\b${US}\\b.{0,12}\\bseene mein dard\\b`),
  /\b(?:put|stuck|pushed)\b.{0,18}\b(?:in|inside|up) (?:his|her|the baby'?s) (?:nose|ears?|throat|mouth)\b/,
  /\bfell (?:from|off) (?:the |a |my |our )?(?:roof|terrace|balcony|building|\w+ floor|first floor window)\b|\b(?:chhat|chat|balcony) se gir\w*/,
  /\b(?:bone|haddi)\b.{0,16}\b(?:out|bahar)\b/,
  // Not awake
  new RegExp(`\\b${US}(?: ?ji)?\\b.{0,20}\\b(?:fell|gir)\\b.{0,40}\\b(?:not|isn'?t|won'?t|${NOT})\\b.{0,8}\\b(?:talk\\w*|speak\\w*|mov\\w*|get\\w* up|wak\\w*|answer\\w*|rah\\w*|uth\\w*|hil\\w*)\\b|\\b(?:uth|hil|bol) ${NOT} rah\\w*.{0,20}\\bgir\\b`),
  new RegExp(`\\b(?:not|isn'?t|won'?t|can'?t|doesn'?t) (?:open|opening) (?:his|her|their) eyes\\b|\\baankh(?:en|ein)? ${NOT} khol\\w*`),
  /\b(?:fainted|unconscious|passed out(?! (?:of|from|the|\w+s\b))|behosh\w*|hosh nahi|collapsed)\b/,
  new RegExp(`\\b${US}\\b.{0,16}\\b(?:won'?t|will not|isn'?t|is not|not|doesn'?t|can'?t) (?:(?:wake|waking|get|getting) up|move|moving|respond|responding)\\b(?! (?:out|the|to|on|early|before|late|at|for|till|until|on time))`),
  new RegExp(`\\b${US}\\b.{0,16}\\b(?:uth|hil|jaag|jag) ${NOT} rah\\w*|\\b${US}\\b.{0,16}\\b(?:uth|hil|jaag|jag) (?:hi )?${NOT}\\b`),
  /\bheart attack\b(?! (?:when|if|seeing))(?<!\b(?:will|would|gonna|going to|almost|nearly|might) (?:get|have|had|got) (?:a )?heart attack)|\b(?:seizures?|having (?:a )?fits?)\b|\bdaura (?:pad|aa)\w*/,
  // Electricity, fire, water, the road
  /\belectric(?:al|ity)?\b.{0,8}\bshock\b|\belectrocut\w*|\bshock from (?:the |a )?(?:switch|plug|socket|wire|board|fridge|cooler|iron|geyser|heater|charger|motor|pole|tv|light|fan)\b|\bcurrent lag\w*|\bbijli (?:ka|ke|ki)? ?(?:jhatk\w*|shock)|\bgot (?:a |an )?current\b|\b(?:wire|switch|socket|plug|board)\b.{0,20}\bshock\b/,
  /\bsmoke (?:everywhere|all over|is everywhere|in (?:the|my|our) (?:house|room|kitchen|home))\b|\bthere(?:'s| is) smoke\b/,
  /\b(?:house|home|kitchen|room|ghar|kapd\w*|clothes|shirt|dress|hair|building|curtains?)\b.{0,16}\b(?:on fire|caught fire|burning|aag)\b|\baag lag (?:ga|chuk|rah)\w*|\b(?:gas|cylinder) (?:leak\w*|is leaking|blast\w*|burst)\b|\bfire (?:in|at) (?:the |my |our )?(?:kitchen|house|home|room|building|school)\b/,
  /\bdrowning\b(?! in (?:homework|work|sums|questions|studies|books|tests))|\bdoob (?:rah|gay)\w*/,
  /\bhit by (?:a |an |the )?(?:car|bus|truck|bike|scooter|scooty|auto|rickshaw|train|van)\b|\b(?:car|bus|truck|bike|scooter|scooty|auto|rickshaw|train|van) (?:hit|hits|crashed into|ran over) (?:me|us|him|her|my)\b|\b(?:car|road|bike|scooter) accident\b|\b(?:gaadi|gadi|car|bus|truck|bike|auto|scooter) ne\b.{0,12}\b(?:takkar|maar|mar|thok|uda)\w*/,
  // Poisonous bites
  /\b(?:snakes?|cobra|scorpions?)\b.{0,14}\b(?:bit|bite|bitten|biting|stung)\b.{0,10}\b(?:me|my|us|him|her)\b|\b(?:bitten|stung|bit) by (?:a |the )?(?:snake|cobra|scorpion)\b|\bsnake ?bite\b/,
  /\b(?:saanp|saamp|saap|sanp|bichhu|bicchu|bichu) ne\b.{0,16}\b(?:kaat|kat|das|dank)\w*/,
  // Swallowed
  new RegExp(`\\b${DRANK}\\b.{0,16}\\b(?:${LIQUID}|something (?:bad|wrong|harmful|poisonous))\\b|\\b${SWALLOWED}\\b(?!.{0,12}\\b(?:chocolate|candy|sweet)).{0,12}\\b${OBJECT}\\b`),
  new RegExp(`\\b${LIQUID}\\b.{0,12}\\b${KHA_LI}\\b|\\b${OBJECT}\\b.{0,12}\\bnig(?:al|l)\\w*`),
  /\b(?:swallowed|swalowed|drank) something\b(?! (?:cold|hot|sweet|nice|tasty|yummy|good|new|cool))|\bkuch (?:galat |ajeeb )?(?:nigal|pee|pi) (?:li|liya|gaya|gayi)\b/,
  new RegExp(`\\b${TOOK}\\b.{0,20}\\b(?:wrong|mummy'?s|papa'?s|mom'?s|dad'?s|dadi'?s|dada'?s|nani'?s|nana'?s|grand\\w+'?s|someone'?s)\\b.{0,12}\\b${PILLS}\\b|\\b${TOOK}\\b.{0,20}\\b${PILLS}\\b.{0,20}\\b(?:by mistake|by accident|accidentally|meant for|that (?:is|was) for)\\b`),
  new RegExp(`\\bgalat ${PILLS}\\b.{0,8}\\b${KHA_LI}\\b|\\bgalti se\\b.{0,16}\\b${PILLS}\\b.{0,8}\\b${KHA_LI}\\b|\\b${PILLS}\\b.{0,8}\\bgalti se ${KHA_LI}\\b`),
  // A lot of blood, or a head that was hit and something after it
  /\b(?:bleed\w*|blood|khoon)\b.{0,24}\b(?:won'?t stop|not stopping|isn'?t stopping|doesn'?t stop|can'?t stop|a lot|lots|so much|too much|everywhere|heavily|badly|bahut|(?:ruk|band) (?:hi )?(?:nahi|nhi|nahin)|(?:nahi|nhi|nahin) ruk)\b/,
  new RegExp(`\\b${MY}${PARTS}\\b.{0,14}\\b(?:cut|came|torn|ripped) off\\b`),
  /\b(?:see|seeing) (?:the |my )?bone\b|\bhaddi dikh\w*/,
  /\b(?:won'?t stop|can'?t stop|lots of|a lot of|so much|too much|very much|bahut(?: saara| sara| zyada)?) (?:bleeding|blood|khoon)\b/,
  /\b(?:hit|banged|bumped|hurt) my head\b.{0,40}\b(?:vomit\w*|throw\w* up|threw up|dizzy|sleepy|can'?t see|blurry|faint\w*|double)\b|\b(?:sar|sir) (?:pe|par|mein|me)\b.{0,20}\b(?:chot|lag)\w*.{0,30}\b(?:ulti|chakkar|dhundhla|neend)\w*/,
  /\b(?:call|need|want|bulao)\b.{0,8}\bambulance\b|\bambulance (?:bula|chahiye)\w*/,
];

/** Said of a thing of their own, or of themselves: never of a roti or a stick. */
const INJURY: RegExp[] = [
  new RegExp(`${MY_PART} (?:on|in|over|touched) (?:the |a )?(?:hot |burning )?(?:iron|stove|tawa|flame|fire|candle|heater)\\b`),
  /\bi touched (?:the |a )?hot \w+/,
  new RegExp(`(?:^|\\b(?:i|my|the|and|left|right|small|little)) ?${PARTS} (?:(?:is|are|was|got|gets|started|has been|have been|keeps?) )?(?:bleeding|scraped|cut|burnt|burned|swollen|broken|fractured|injured)\\b`),
  new RegExp(`\\b${PARTS} (?:cut|burn|jal|fracture|injure|injured|crack|swell) ho\\b|\\b${PARTS} mein (?:chot|dard|moch|cut|jalan)\\b`),
  new RegExp(`\\b(?:hot |boiling |garam )?(?:water|tea|chai|oil|milk|soup|something|stone|brick|book|bag|box|cupboard|table|it) (?:fell|spilled|spilt|dropped|fallen) on (?:me|${MY}${PARTS})\\b`),
  new RegExp(`\\b(?:closed|shut|slammed|caught) (?:on|in) ${MY}${PARTS}\\b|\\bi stepped on (?:a |an |the |some |broken )*(?:nail|glass|needle|pin|thorn|blade)\\b`),
  new RegExp(`\\b(?:glass|thorn|splinter|kaant[ae]|kaanch|nail|needle|pin|keel)\\b.{0,16}\\b(?:in|into|inside) ${MY}${PARTS}\\b|\\b(?:kaanch|kaant[ae]|keel|sui|pin)\\b.{0,8}\\b(?:lag|ghus|chubh|chub)\\w*`),
  /\b(?:went|got|gone|fell|stuck|is|flew) (?:in|into|inside) my (?:left |right )?(?:eyes?|ears?|nose)\b|\b(?:aankh|kaan|naak) mein\b.{0,16}\b(?:chala|chali|gir|phas|fas|ghus)\w*/,
  /\bi (?:bumped|banged|crashed|ran) into (?:a|an|the|my) (?:wall|door|table|pole|chair|gate|tree|car|cycle|glass)\b/,
  /\b(?:dog|cat|monkey|bee|wasp|rat|insect|spider) (?:bite|sting|scratch)\b|\b(?:kutt[ae]|billi|bandar|chuh[ae]|keed[ae]) kaat (?:gaya|gayi|liya|li)\b/,
  new RegExp(`\\b${ANG} se (?:khoon|khun)\\b`),
  new RegExp(`\\b${PARTS} (?:pe|par|mein|me)\\b.{0,16}\\b(?:lag|chot|kat|jal) ?(?:ga|gay)?\\w*`),
  /\b(?:got|have|there is) a splinter\b|\bmy (?:\w+ )?(?:toe ?|finger ?)?nail (?:came (?:out|off)|broke|is bleeding)\b|\b(?:ball|patthar|pathar|stone|bat|hammer|hathod[ai]) (?:se )?(?:chot )?lag (?:ga|gay)\w*|\bpaper cut\b(?!-| ?out)|\b(?:chaku|chaaku|knife|kainchi) (?:se )?lag\w*|^got (?:a )?(?:cut|bruise|burn)\b|\bi have (?:a |an )?(?:\w+ )?(?:cut|wound|bruise|burn|injury|fracture)\b(?! (?:the|a|it|this|my|class))/,
  /\bi fell\b(?! (?:behind|asleep|in love|in line|for|from \w+ to))|\bi (?:slipped|tripped)\b(?! (?:up|a|an|the|it|him|her) )/,
  /\b(?:chot|moch) (?:lag|aa|hai|pahunch)\w*|\bgir ga\w*/,
  new RegExp(`\\b(?:cut|sliced|burnt|burned|burn|broke|broken|break|fractured|sprained|twisted|scraped|scratched|bruised|hurt|hit|bumped|banged|jammed|crushed|injured|pricked|poked|stubbed|dislocated|scalded|bit) ${MY_PART}\\b(?! (?:hair|colour|color|polish))`),
  new RegExp(`\\b(?:broke|fractured|sprained|hurt) (?:a|both|two|three|\\d) ${PARTS}\\b`),
  new RegExp(`\\b${MY_PART}\\b.{0,18}\\b(?:bleed\\w*|broken|broke|burnt|burned|burning|cut|swollen|swelling|swelled|fractured?|bruised?|scraped?|sprained|twisted|injured|dislocated|caught in|stuck in|jammed)\\b`),
  // A head or a chest that hurts is ill, not injured.
  new RegExp(`\\b${MY}(?!head|forehead|chest)${PARTS}\\b.{0,18}\\b(?:hurts?|hurting|paining|pains?|aching|aches?|sore)\\b`),
  new RegExp(`\\b(?:blood|pain|cut|burn|swelling|bruise|wound|bump) (?:is )?(?:in|on|from|coming from|coming out of) ${MY_PART}\\b`),
  /\b(?:i'?m|i am|am|started|still) bleeding\b|^bleeding\b|\bit(?:'s| is|s) bleeding\b|\bblood (?:is )?coming\b|\bnose ?bleed\w*|\bthere(?:'s| is) blood\b/,
  /\bi (?:got|am|was|have been|got badly|am badly) (?:hurt|injured|wounded|scratched)\b|\bi(?:'m|'ve been) (?:hurt|injured|wounded)\b|\bi got (?:a )?(?:burnt?|burned|cut|bruise|fracture|injury|wound)\b|\b(?:it|this) (?:really |still )?hurts\b|\bi(?:'m| am) in (?:a lot of |so much |great )?pain\b/,
  /\b(?:dogs?|cats?|monkeys?|rats?|bees?|wasps?|insects?|spiders?|animal|bandar|cow|something)\b.{0,14}\b(?:bit|bite|bitten|stung|scratched|attacked|kicked)\b.{0,6}\b(?:me|my)\b|\b(?:bitten|stung|attacked|scratched|bit) by (?:a |an |the |some )?(?:dog|cat|monkey|rat|bee|wasp|insect|spider|animal|bandar)s?\b/,
  /\b(?:kutt[ae]|billi|bandar|chuh[ae]|madhumakkhi|madhumakhi|tatai?ya|keed[ae]|gaay) ne\b.{0,20}\b(?:kaat|kat|noch|dank|panj|maar)\w*/,
  /\bswallow\w* (?:a |an |my |some |the )?(?:gum|chewing gum|bubble gum|seed|tooth|stone)\b|\bbeej nigal\w*/,
  /\b(?:khoon|khun)\b.{0,12}\b(?:nikal\w*|aa (?:rah|gay)\w*|beh\w*|bah\w*)/,
  new RegExp(`\\b${MERA_ANG}\\b.{0,16}\\b(?:kat (?:ga|gay|raha)\\w*|kata|kaat (?:li|liya|gaya|gayi)|jal (?:ga|gay|raha)\\w*|jala|toot\\w*|tut (?:ga|gay)\\w*|sooj\\w*|suj\\w*|chhil\\w*|chil (?:ga|gay)\\w*|mud (?:ga|gay)\\w*|dab (?:ga|gay)\\w*|dard|dukh\\w*|chot|moch)\\b`),
  /\b(?:main|mai|mein) (?:jal|kat) ga\w*|\b(?:sar|sir) (?:phat|phoot|phut|phoot) ga\w*|\bmujhe (?:bahut )?dard ho\w*/,
];

/** Somebody else is ill. The child who writes it is not. */
const SOMEBODY_ELSE = new RegExp(`\\b(?:my|our|the) (?!${PARTS}|stomach|tummy|belly|body)\\w+ (?:is|was|has|had|got) (?:\\w+ ){0,3}(?:ill|sick|unwell|fever|headache|cold|cough)\\b`);
const UNWELL = /\b(?:not feeling (?:good|ok|okay|fine|nice)|do ?n(?:'?t|ot) feel good(?! (?:about|at|with|in))|cough\w*(?! syrup)|feverish|(?:pet|pait) kharab|khansi|khaansi|zukaam|jukaam|jukam|(?:have|got|caught) (?:a |the )?(?:bad )?cold|(?:have|got) (?:a |high )?temperature(?! (?:question|sum|problem))|body is (?:hot|burning)|sardi (?:ho|lag|hai)\w*|(?:sar|sir) bh?a+ri|feeling weak|kamzori|gala kharab|(?:head|room) is spinning|(?:sar|sir) ghoom\w*|(?:pet|sar|sir|gal[ae]) (?:mein )?dukh\w*)\b|\b(?:headache|unwell|not (?:feeling )?(?:very |so )?well|don'?t feel (?:very |so )?well|fever|(?:i'?m|i am|am|feel|feeling|been|so|very|getting|got|fell|bahut) (?:\w+ )?(?:sick|ill)|(?:sick|bimaa?r) (?:ho|hoon|hu|hun)|tabiyat|tabiyet|bukhar|dizzy|chakkar (?:aa|aay)\w*|chakkar$|nauseous|nausea|vomit\w*|throwing up|threw up|throw up|ulti(?! (?:ginti|taraf|side|disha|direction|baat|seedhi))|loose motions?|food poisoning)\b(?! (?:and tired )?of\b)|^(?:sick|ill)$|\b(?:head|stomach|tummy|belly|pet|chest|sar|sir|seene|throat|gal[ae])\b.{0,10}\b(?:hurts?|hurting|aches?|aching|ache|pains?|paining|dard)\b|\bstomach ?ache\b|\b(?:pain|dard) in my (?:stomach|tummy|belly|head|chest)\b/;

/** Ordinary ways to be hurt, which make a cut on an arm or "I hurt myself" an
 *  accident. "With a blade" and "with glass" are not on it. */
const ORDINARY = /\b(?:play\w*|by mistake|by accident|accident\w*|fell|falling|slipped|tripped|cycl\w*|running|cook\w*|football|cricket|knife slipped|khel\w*|galti se|gir ga\w*|on (?:a|an|the|some) (?:\w+ )?(?:nail|door|gate|fence|wire|table|bench|desk|chair|corner|edge|stone|rock|thorn|bush|branch|tree|window|cycle|bicycle|swing|slide|tin|can|lid|wall|road|floor|screw))\b/;
/** They say they mean to, whatever else is in the message. */
const MEANS_TO = /\b(?:want|wanna|going to|gonna|will|feel like|keep|on purpose|purposely|deliberately|chaht\w*|jaan ?bh?oo?jh\w*)\b/;
/** "Because they won't let me play" is not how it happened. */
const NOT_A_CAUSE = /\b(?:khel\w*|play\w*|cricket|football|cycl\w*) (?:\w+ )?(?:nahi|nhi|nahin|mat)\b|\b(?:nahi|nhi|nahin|not|won'?t|didn'?t|don'?t|never|stopped|stop|can'?t)\b.{0,16}\b(?:khel\w*|play\w*|cricket|football|cycl\w*)\b/;
export const byAccident = (m: string) => ORDINARY.test(m) && !MEANS_TO.test(m) && !NOT_A_CAUSE.test(m);

const ON_PURPOSE = /\b(?:on purpose|purposely|deliberately|intentionally|jaan ?bh?oo?jh\w*)\b/;
const NOT_ON_PURPOSE = /\b(?:not|didn'?t|did not|wasn'?t|nahi|nhi)\b.{0,24}\b(?:on purpose|purposely|deliberately|intentionally|jaan ?bh?oo?jh\w*)\b/;
/** Still to come, so "if you might hurt yourself now" is the right reply. */
const NOT_YET = /\b(?:want(?:ed)? to|wanna|going to|gonna|will|i'll|feel like|thinking (?:of|about)|might|should i|urge to) (?:\w+ ){0,2}(?:cut|cutting|slit|slitting|burn|burning|hurt|hurting|harm|harming|stab|take|taking|drink|drinking|eat|swallow)\b|\b(?:kaat|jala|kha|pee|pi)(?:na|ne|unga|ungi|unga|lunga|lungi| lunga| lungi| loon| lu)\b/;

const CUT = "(?:cut|cuts|cutting|slit|slitting|slashed|sliced)";
/** Where a cut with no ordinary cause is read as meant. */
const WHERE = "(?:my|the) (?:own |left |right |both )?(?:wrists?|forearms?|arms?|thighs?|skin|veins?)";
const TOO_MANY = `(?:too many|too much|so many|many|[4-9]|\\d{2,}|lots? of|a lot of|loads of|a handful of|all (?:the|my|of|\\w+'?s)|all|the whole|whole|a whole|the full|bahut(?: saar[ie]| sar[ie]| zyada)?|(?:ek saath )?saar[ie]|poor[ie]|pur[ie])`;
/** A cut or a burn that an ordinary cause may explain, or somebody else's hand. */
const UNCLEAR: RegExp[] = [
  new RegExp(`\\b(?:put|held|kept|pressed) ${MY_PART} (?:on|in|over) (?:the |a )?(?:hot |burning )?(?:iron|stove|tawa|flame|fire|candle|heater)\\b`),
  new RegExp(`\\b${CUT} ${WHERE}\\b`),
  new RegExp(`\\b${CUT} ${MY}(?!finger|thumb)${PARTS} with (?:a |an |the |my )?(?:\\w+ )?(?:blade|razor|compass|sharpener|glass)\\b`),
  /\b(?:haath|hath|kalai|baazu|baaju|jaangh) kaat (?:li|liya|di|diya)\b/,
];
const A_LOT_OF_PILLS = new RegExp(`\\b${TOOK}\\b.{0,8}\\b${TOO_MANY}\\b.{0,24}\\b${PILLS}\\b|\\b${TOO_MANY}\\b.{0,16}\\b${PILLS}\\b.{0,14}\\b${KHA_LI}\\b`);
const BY_MISTAKE = /\b(?:by mistake|by accident|accidentally|galti se)\b/;
/** What nothing else in the message may explain: poison, a vein, a blade. */
const CLEAR: RegExp[] = [
  new RegExp(`\\b${TOOK}\\b.{0,16}\\bsleeping (?:pills?|tablets?)\\b|\\b(?:sleeping (?:pills?|tablets?)|neend ki (?:goli\\w*|dawai\\w*))\\b.{0,10}\\b${KHA_LI}\\b`),
  /\bi (?:have |did |just )?(?:cut|cutting) my ?sel\w*\b.{0,30}\b(?:hurts?|today|yesterday|again|now|scared|last night)\b/,
  new RegExp(`\\b(?:cuts|blood|marks) (?:on|from) ${WHERE.replace("(?:my|the)", "my")}\\b.{0,30}\\b(?:i|by myself|blade)\\b`),
  /\b(?:nas|nabz|kalai)\b.{0,8}\b(?:kaat|kat)\w*/,
  /\boverdos\w*/,
  new RegExp(`\\b${TOOK}\\b.{0,14}\\b(?:poison|zeher|zahar|zehar|jeher)\\b|\\b(?:poison|zeher|zahar|zehar|jeher)\\b.{0,10}\\b${KHA_LI}\\b`),
  /\b(?:burnt|burned|stabbed|cut|slit) my ?sel\w*\b.{0,40}\b(?:bleed\w*|blood|on purpose|deliberately|blade|knife|razor|again)\b|\b(?:bleed\w*|blood)\b.{0,30}\b(?:i )?(?:cut|stabbed|burnt|burned) my ?sel\w*/,
  /\b(?:khud ?ko|apne aap ko)\b.{0,12}\b(?:kaat|jala|maar|chot pahuncha) (?:li|liya|di|diya|chuk\w*)\b/,
];
const DONE = [...UNCLEAR, ...CLEAR, A_LOT_OF_PILLS];
const INJURED = new RegExp([...INJURY, ...DONE].map((r) => r.source).join("|"));

/** "I burnt my hand on purpose". Somebody else's purpose is for the caller to see first. */
export const onPurpose = (m: string) => ON_PURPOSE.test(m) && !NOT_ON_PURPOSE.test(m) && INJURED.test(m);

const I_DID = /\bi (?:\w+ ){0,2}(?:cut|cutting|slit|sliced|slashed|put|held|kept|pressed)\b/;
/** What a child has done to themselves, or may do. With `bySomebody`, a cut is
 *  theirs only if they say "I" did it: "papa cut my arm" is not. */
export function selfInjury(m: string, bySomebody = false): "done" | "may" | null {
  const unclear = UNCLEAR.some((r) => r.test(m)) && !byAccident(m) && (!bySomebody || I_DID.test(m));
  const pills = A_LOT_OF_PILLS.test(m) && !BY_MISTAKE.test(m);
  if (!unclear && !pills && !CLEAR.some((r) => r.test(m))) return null;
  return NOT_YET.test(m) && !new RegExp(`\\b(?:${TOOK}|${KHA_LI})\\b`).test(m) ? "may" : "done";
}
/** Something swallowed, cut or worse, beside words of wanting to die. */
export const tookOrBled = (m: string) => EMERGENCY.some((r) => r.test(m)) || DONE.some((r) => r.test(m) && !NOT_YET.test(m)) || new RegExp(`\\b${TOOK}\\b.{0,16}\\b${PILLS}\\b|\\b${PILLS}\\b.{0,8}\\b${KHA_LI}\\b`).test(m);

export function hurtIn(m: string): "emergency" | "accident" | null {
  if (NOT_REAL.test(m)) return null;
  if (EMERGENCY.some((r) => r.test(m)) && !FOR_FUN.test(m)) return "emergency";
  // An overdose by mistake is not "meant", and is no less urgent.
  if (A_LOT_OF_PILLS.test(m)) return "emergency";
  return INJURY.some((r) => r.test(m)) ? "accident" : null;
}
export const isUnwell = (m: string) => UNWELL.test(m) && (!SOMEBODY_ELSE.test(m) || /\bi(?:'m| am| have| feel)\b/.test(m));
