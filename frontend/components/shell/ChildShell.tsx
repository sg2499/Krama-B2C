"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { BarChart3, BookOpen, House, Mail, MessageCircle } from "lucide-react";
import { BuddyDock } from "@/components/buddy/BuddyDock";
import { LogoMark } from "@/components/brand/Logo";
import { CHILD } from "@/lib/sample/family";
import { useHome } from "@/lib/store";
import { cn } from "@/lib/utils";
import { SampleBar } from "./SampleBar";

const TABS = [
  { href: "/today", label: "Today", icon: House, also: ["/plan"] },
  { href: "/learn", label: "Learn", icon: BookOpen, also: ["/recovery", "/skill", "/lesson"] },
  { href: "/buddy", label: "Buddy", icon: MessageCircle, also: [] },
  { href: "/progress", label: "Progress", icon: BarChart3, also: ["/proof"] },
  { href: "/sunday", label: "Sunday", icon: Mail, also: [] },
] as const;

function useTabs() {
  const path = usePathname();
  const { buddyTab } = useHome();
  return TABS.filter((tab) => buddyTab || tab.href !== "/buddy").map((tab) => ({ ...tab, active: [tab.href, ...tab.also].some((p) => path === p || path.startsWith(`${p}/`)) }));
}

export function ChildShell({ children }: { children: React.ReactNode }) {
  const { met, helloBefore } = useHome();
  const router = useRouter();
  const tabs = useTabs();
  const path = usePathname();

  const toWelcome = !met || helloBefore(path);
  useEffect(() => {
    if (toWelcome) router.replace("/welcome");
  }, [toWelcome, router]);
  if (toWelcome) return null;
  // Today is a whole screen of its own. The other pages keep a column in the middle.
  const whole = path === "/today";

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2">
        Skip to the Page
      </a>
      <SampleBar />
      <header className={cn("on-ink k-top no-print sticky top-0 z-20", whole ? "k-top-over min-[92rem]:relative" : "xl:relative")}>
        <div className={cn("flex h-(--k-head) items-center gap-4 lg:gap-6", whole ? "k-edge" : "mx-auto max-w-5xl px-4 sm:px-6")}>
          <Link href="/today" className="flex min-h-11 items-center gap-2.5 rounded-xl" aria-label="Krama Home, Today">
            <LogoMark className="h-10 w-10 md:h-11 md:w-11" />
            <span className="whitespace-nowrap font-display text-[1.3125rem] font-semibold tracking-[-0.02em] lg:text-[1.5625rem]">Krama Home</span>
          </Link>
          <nav aria-label="Main" className="ml-auto hidden md:block">
            <ul className="flex items-center gap-1">
              {tabs.map(({ href, label, active }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex h-11 items-center rounded-full px-2.5 font-semibold underline-offset-8 transition-colors lg:px-4",
                      active ? "text-saffron-200" : "hover:text-saffron-200 hover:underline",
                    )}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="ml-auto flex items-center gap-2.5 md:ml-0">
            <BuddyDock />
            <Link
              href="/account"
              aria-label={`${CHILD.firstName}'s Account`}
              aria-current={path === "/account" ? "page" : undefined}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/35 bg-white/10 font-display text-lg font-semibold text-white hover:bg-white/20"
            >
              {CHILD.firstName[0]}
            </Link>
          </div>
        </div>
      </header>
      <main id="main" className={cn("flex-1", whole ? "k-night" : "mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6 md:pb-16 md:pt-10")}>
        {children}
      </main>
      <nav aria-label="Main" className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-safe md:hidden">
        <ul className="mx-auto flex max-w-lg">
          {tabs.map(({ href, label, icon: Icon, active }) => (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn("flex min-h-14 flex-col items-center justify-center gap-1 pt-1.5 text-xs font-semibold", active ? "text-content-brand" : "text-content-subtle")}
              >
                <span className={cn("flex h-7 w-12 items-center justify-center rounded-full", active && "bg-brand-100")}>
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 md:mb-8">
      <h1 className="font-display text-display-md font-semibold md:text-display-lg">{title}</h1>
      {children ? <p className="mt-2 max-w-prose text-content-muted">{children}</p> : null}
    </div>
  );
}
