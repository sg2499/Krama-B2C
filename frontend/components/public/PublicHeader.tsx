"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { NIGHT_PAGES, PUBLIC_PAGES } from "@/lib/publicPages";
import { cn } from "@/lib/utils";
import { ButtonLink } from "@/components/ui/Button";
import { StartButtons } from "./StartButtons";
import { useKept } from "./useKept";

/** Pages that are the way in themselves, so the header doesn’t offer it again. */
const WAY_IN = /^\/(?:join|sign-in|forgotten-password)(?:\/|$)/;

export function PublicHeader() {
  const path = usePathname();
  const { met } = useKept();
  const wayIn = WAY_IN.test(path);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  // A new page starts with the menu closed.
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header
      // Leaving the menu with the Tab key closes it, so nothing is reached behind it.
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      className={cn("on-ink k-top sticky top-0 z-20", NIGHT_PAGES.includes(path) ? "k-top-over min-[92rem]:relative" : "xl:relative")}
    >
      <div className="k-edge flex h-(--k-head) items-center gap-4">
        <Link href="/" className="flex min-h-11 items-center gap-2.5 rounded-xl" aria-label="Krama Home, Home Page">
          <LogoMark className="h-10 w-10 md:h-11 md:w-11" />
          <span className="whitespace-nowrap font-display text-[1.3125rem] font-semibold tracking-[-0.02em] md:text-[1.5625rem]">Krama Home</span>
        </Link>
        <nav aria-label="Main" className={cn("ml-auto hidden lg:block", wayIn && "-mr-3 xl:-mr-4")}>
          <ul className="flex items-center gap-1">
            {PUBLIC_PAGES.filter((p) => p.menu).map(({ href, label }) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={path === href ? "page" : undefined}
                  className={cn(
                    "inline-flex h-11 items-center rounded-full px-3 font-semibold underline-offset-8 transition-colors xl:px-4",
                    path === href ? "text-saffron-200" : "hover:text-saffron-200 hover:underline",
                  )}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {met || wayIn ? null : (
          <ButtonLink href="/sign-in" variant="quiet" className="hidden rounded-[14px] text-base lg:inline-flex">
            Sign In
          </ButtonLink>
        )}
        {/* The front page has this button on its first screen already. */}
        {wayIn || (path === "/" && !met) ? null : <StartButtons withTry={false} size="md" className="hidden xl:flex" />}
        <button
          ref={button}
          type="button"
          aria-expanded={open}
          aria-controls="menu"
          onClick={() => setOpen(!open)}
          className="ml-auto inline-flex h-11 items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 text-sm font-semibold hover:bg-white/20 lg:hidden"
        >
          {open ? <X className="h-4 w-4" aria-hidden /> : <Menu className="h-4 w-4" aria-hidden />}
          {open ? "Close" : "Menu"}
        </button>
      </div>
      <nav id="menu" aria-label="All Pages" hidden={!open} className="on-paper max-h-[calc(100dvh-7rem)] overflow-y-auto border-t border-line bg-surface text-content lg:hidden">
        <ul className="k-edge py-2">
          {PUBLIC_PAGES.map(({ href, label }) => (
            <li key={href} className="border-b border-line last:border-b-0">
              <Link href={href} onClick={() => setOpen(false)} aria-current={path === href ? "page" : undefined} className={cn("flex min-h-12 items-center font-semibold", path === href && "text-content-brand")}>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
