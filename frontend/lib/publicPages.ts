/** The public pages, in one list, so the menu and the footer can't disagree. */
export type PublicPage = { href: string; label: string; group: "Krama Home" | "Our Promises" | "Legal"; menu?: true };

export const PUBLIC_PAGES: readonly PublicPage[] = [
  { href: "/sign-in", label: "Sign In", group: "Krama Home" },
  { href: "/how-it-works", label: "How It Works", group: "Krama Home", menu: true },
  { href: "/try", label: "Try One Skill", group: "Krama Home", menu: true },
  { href: "/what-you-get", label: "What You Get", group: "Krama Home", menu: true },
  { href: "/safety", label: "Safety and Your Child’s Data", group: "Our Promises" },
  { href: "/money-promise", label: "Our Money Promise", group: "Our Promises" },
  { href: "/help", label: "Help", group: "Krama Home", menu: true },
  { href: "/privacy", label: "Privacy Notice", group: "Legal" },
  { href: "/terms", label: "Terms", group: "Legal" },
  { href: "/refunds", label: "Refunds", group: "Legal" },
];

export const PAGE_GROUPS = ["Krama Home", "Our Promises", "Legal"] as const;
