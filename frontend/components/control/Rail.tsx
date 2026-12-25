"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/lib/utils";

export type Place = { href: string; label: string; count?: number };
export type Group = { name?: string; places: Place[] };

/** Krama Control's own frame. The dark rail is on no other page, so it can't be
 *  taken for a child's or a parent's. */
export function Rail({ home, homeLabel, groups, strip, foot, closed = false, children }: {
  home: string;
  homeLabel: string;
  groups: Group[];
  strip?: React.ReactNode;
  /** At the end of the rail and of the menu. */
  foot?: React.ReactNode;
  /** True while something covers the page: an open menu would lie over it. */
  closed?: boolean;
  children: React.ReactNode;
}) {
  const [menu, setMenu] = useState(false);
  return (
    <div className="flex min-h-dvh flex-col bg-ink-50 lg:pl-64">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2">
        Skip to the Page
      </a>
      <aside aria-label="Krama Control" className="on-ink fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-y-auto bg-brand-950 px-3 py-5 text-white lg:flex">
        <Name home={home} label={homeLabel} className="px-3" />
        <nav aria-label="Main" className="mt-7">
          <Places groups={groups} dark />
        </nav>
        {foot ? <div className="mt-auto pt-6">{foot}</div> : null}
      </aside>
      <header className="on-ink sticky top-0 z-20 flex h-16 items-center justify-between gap-3 bg-brand-950 px-4 text-white sm:px-6 lg:hidden">
        <Name home={home} label={homeLabel} />
        <button type="button" onClick={() => setMenu(true)} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 px-4 text-sm font-semibold hover:bg-white/10">
          <Menu className="h-4 w-4" aria-hidden />
          Menu
        </button>
      </header>
      {strip}
      <main id="main" className="mx-auto w-full max-w-4xl flex-1 px-4 pb-16 pt-7 sm:px-6 lg:px-8 lg:pt-10">
        {children}
      </main>
      <Modal open={menu && !closed} onClose={() => setMenu(false)} title="Krama Control" size="sm">
        <nav aria-label="Main">
          <Places groups={groups} onGo={() => setMenu(false)} />
        </nav>
        {foot ? <div className="on-ink mt-5 rounded-2xl bg-brand-950 p-3 text-white">{foot}</div> : null}
      </Modal>
    </div>
  );
}

function Name({ home, label, className }: { home: string; label: string; className?: string }) {
  return (
    <Link href={home} className={cn("flex min-h-11 items-center gap-2.5 rounded-xl", className)} aria-label={label}>
      <LogoMark className="h-9 w-9" />
      <span className="whitespace-nowrap font-display text-xl font-semibold tracking-tight">Krama Control</span>
    </Link>
  );
}

function Places({ groups, dark = false, onGo }: { groups: Group[]; dark?: boolean; onGo?: () => void }) {
  const path = usePathname();
  const id = useId();
  const row = (p: Place) => {
    const here = path === p.href || path.startsWith(`${p.href}/`);
    return (
      <li key={p.href}>
        <Link
          href={p.href}
          onClick={onGo}
          aria-current={here ? "page" : undefined}
          className={cn(
            "flex min-h-11 items-center justify-between gap-3 rounded-xl px-3 py-1.5 font-semibold",
            dark ? (here ? "bg-white/14 text-white" : "text-white/80 hover:bg-white/8 hover:text-white") : here ? "bg-surface-brand text-content-brand" : "hover:bg-surface-sunken",
          )}
        >
          {p.label}
          {p.count ? (
            <span className={cn("inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs tabular-nums", p.href.endsWith("worrying") ? "bg-saffron-300 text-brand-950" : dark ? "bg-white/16 text-white" : "bg-ink-100 text-ink-800")}>
              {p.count}
              <span className="sr-only"> waiting</span>
            </span>
          ) : null}
        </Link>
      </li>
    );
  };
  return (
    <div className="grid gap-3">
      {groups.map(({ name, places }, i) => (
        <div key={places[0]!.href}>
          {name ? <p id={`${id}-${i}`} className={cn("px-3 pb-0.5 text-sm", dark ? "text-white/70" : "text-content-muted")}>{name}</p> : null}
          <ul aria-labelledby={name ? `${id}-${i}` : undefined} className="grid gap-0.5">{places.map(row)}</ul>
        </div>
      ))}
    </div>
  );
}
