"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { PUBLIC_PAGES } from "@/lib/publicPages";
import { cn } from "@/lib/utils";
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
      className="sticky top-0 z-20 border-b border-line bg-surface xl:static"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="flex min-h-11 items-center gap-2.5 rounded-xl" aria-label="Krama Home, Home Page">
          <LogoMark className="h-9 w-9" />
          <span className="whitespace-nowrap font-display text-xl font-semibold tracking-tight">Krama Home</span>
        </Link>
        <nav aria-label="Main" className="ml-auto hidden lg:block">
          <ul className="flex items-center gap-1">
            {PUBLIC_PAGES.filter((p) => p.menu).map(({ href, label }) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={path === href ? "page" : undefined}
                  className={cn(
                    "inline-flex h-11 items-center rounded-full px-3.5 text-sm font-semibold transition-colors",
                    path === href ? "bg-surface-brand text-content-brand" : "text-content-muted hover:bg-surface-sunken hover:text-content",
                  )}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {met || wayIn ? null : (
          <Link href="/sign-in" className="hidden h-11 items-center whitespace-nowrap rounded-full px-3 text-sm font-semibold text-content-brand hover:bg-surface-brand lg:inline-flex">
            Sign In
          </Link>
        )}
        {wayIn ? null : <StartButtons withTry={false} size="md" className="hidden lg:flex" />}
        <button
          ref={button}
          type="button"
          aria-expanded={open}
          aria-controls="menu"
          onClick={() => setOpen(!open)}
          className="ml-auto inline-flex h-11 items-center gap-2 rounded-full border border-line-strong px-4 text-sm font-semibold hover:bg-surface-brand lg:hidden"
        >
          {open ? <X className="h-4 w-4" aria-hidden /> : <Menu className="h-4 w-4" aria-hidden />}
          {open ? "Close" : "Menu"}
        </button>
      </div>
      <nav id="menu" aria-label="All Pages" hidden={!open} className="max-h-[calc(100dvh-7rem)] overflow-y-auto border-t border-line bg-surface lg:hidden">
        <ul className="mx-auto max-w-6xl px-4 py-2 sm:px-6">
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
