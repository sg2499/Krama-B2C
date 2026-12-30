/** The public pages, in one list, so the menu and the footer can't disagree. */
export type PublicPage = {
  href: string;
  label: string;
  /** In the top bar of a wide screen. Every page is in a phone's menu. */
  menu?: true;
};

export const PUBLIC_PAGES: readonly PublicPage[] = [
  { href: "/sign-in", label: "Sign In" },
  { href: "/how-it-works", label: "How It Works", menu: true },
  { href: "/try", label: "Try One Skill", menu: true },
  { href: "/what-you-get", label: "What You Get", menu: true },
  { href: "/safety", label: "Safety and Your Child’s Data" },
  { href: "/money-promise", label: "Our Money Promise" },
  { href: "/help", label: "Help", menu: true },
  { href: "/privacy", label: "Privacy Notice" },
  { href: "/terms", label: "Terms" },
  { href: "/refunds", label: "Refunds" },
];

/** Pages that are the way in themselves: joining, signing in, a new password. */
export const isWayIn = (path: string): boolean => /^\/(?:join|sign-in|forgotten-password)(?:\/|$)/.test(path);
/** Pages that open on the night, which the top bar lies over. */
export const isNight = (path: string): boolean => path === "/" || isWayIn(path) || PUBLIC_PAGES.some((page) => page.href === path);

/** One exchange with the Buddy for the front page. A public page never loads the
 *  Buddy itself, so its words are written here, and a test checks that the
 *  Buddy really answers this way. They fit any subject. */
export const BUDDY_EXAMPLE = {
  english: { child: "This is too hard", buddy: "Hard is allowed. Tell me the last line that still made sense, and we’ll start from there." },
  hinglish: { child: "Yeh bahut mushkil hai", buddy: "Mushkil hona allowed hai. Batao kahan tak samajh aaya, wahin se shuru karte hain." },
} as const;
