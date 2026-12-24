"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { BarChart3, BookOpen, ChevronLeft, House, Mail, MessageCircle } from "lucide-react";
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
  const { withBuddy } = useHome();
  return TABS.filter((tab) => withBuddy || tab.href !== "/buddy").map((tab) => ({ ...tab, active: [tab.href, ...tab.also].some((p) => path === p || path.startsWith(`${p}/`)) }));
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

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2">
        Skip to the Page
      </a>
      <SampleBar />
      <header className="no-print sticky top-0 z-20 border-b border-line bg-surface xl:static">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-4 px-4 lg:gap-6 sm:px-6">
          <Link href="/today" className="flex min-h-11 items-center gap-2.5 rounded-xl" aria-label="Krama Home, Today">
            <LogoMark className="h-9 w-9" />
            <span className="whitespace-nowrap font-display text-xl font-semibold tracking-tight">Krama Home</span>
          </Link>
          <nav aria-label="Main" className="ml-auto hidden md:block">
            <ul className="flex items-center gap-1">
              {tabs.map(({ href, label, active }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex h-10 items-center rounded-full px-3 text-sm font-semibold transition-colors lg:px-4",
                      active ? "bg-surface-brand text-content-brand" : "text-content-muted hover:bg-surface-sunken hover:text-content",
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
              className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-brand-700 font-display text-lg font-semibold text-white hover:bg-brand-800"
            >
              {CHILD.firstName[0]}
            </Link>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-6 sm:px-6 md:pb-16 md:pt-10">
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

/** The way back up: from a skill to its chapter, from a chapter to the book. */
export function Back({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="-ml-1.5 inline-flex min-h-11 items-center gap-1 rounded-full pr-3 font-medium text-content-muted hover:text-content-brand">
      <ChevronLeft className="h-5 w-5 shrink-0" aria-hidden />
      <span>{children}</span>
    </Link>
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
