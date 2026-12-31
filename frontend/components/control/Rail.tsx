"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { Modal } from "@/components/ui/Modal";
import { holds, isAt, type Page, type Place } from "@/lib/menu";
import { cn } from "@/lib/utils";

/** Krama Control's own frame: the menu in the night on the left, or behind one
 *  button on a narrow window. No page of a child's or a parent's has it. */
export function Rail({ home, homeLabel, places, strip, foot, closed = false, children }: {
  home: string;
  homeLabel: string;
  places: Place[];
  strip?: React.ReactNode;
  /** At the end of the rail and of the menu. */
  foot?: React.ReactNode;
  /** True while something covers the page: an open menu would lie over it. */
  closed?: boolean;
  children: React.ReactNode;
}) {
  const [menu, setMenu] = useState(false);
  return (
    <div className="kc">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2 focus:text-content">
        Skip to the Page
      </a>
      <aside aria-label="Krama Control" className="on-ink kc-rail">
        <Name home={home} label={homeLabel} />
        <nav aria-label="Main">
          <Places places={places} />
        </nav>
        {foot ? <div className="kc-foot">{foot}</div> : null}
      </aside>
      <header className="on-ink kc-bar">
        <Name home={home} label={homeLabel} />
        <button type="button" onClick={() => setMenu(true)} className="kc-menu">
          <Menu className="h-4 w-4" aria-hidden />
          Menu
        </button>
      </header>
      {strip}
      <main id="main">{children}</main>
      <Modal open={menu && !closed} onClose={() => setMenu(false)} title="Krama Control" look="home">
        <nav aria-label="Main" className="kc-all mt-3">
          <Places places={places} all onGo={() => setMenu(false)} />
        </nav>
        {foot ? <div className="on-ink kc-foot mt-5 rounded-2xl bg-brand-950 pb-2.5 text-white">{foot}</div> : null}
      </Modal>
    </div>
  );
}

function Name({ home, label }: { home: string; label: string }) {
  return (
    <Link href={home} className="kc-name" aria-label={label}>
      <LogoMark className="h-9 w-9" />
      <span className="whitespace-nowrap">Krama Control</span>
    </Link>
  );
}

function Places({ places, all = false, onGo }: { places: Place[]; all?: boolean; onGo?: () => void }) {
  const path = usePathname();
  const line = (p: Page, { here, first, quiet }: { here: boolean; first?: boolean; quiet?: boolean }) => (
    <Link href={p.href} onClick={onGo} aria-current={here ? "page" : undefined} className={cn("kc-place", here && "kc-here")}>
      {p.label}
      {p.count && !quiet ? (
        <span className={cn("kc-number", first && "kc-number-first")}>
          {p.count}
          <span className="sr-only"> waiting</span>
        </span>
      ) : null}
    </Link>
  );
  return (
    <ul className="grid gap-0.5">
      {places.map((place) => {
        const here = holds(place, path);
        const open = place.pages && (all || here);
        return (
          <li key={place.label}>
            {/* Its pages carry their own counts once they show. */}
            {place.pages && all ? <p className="kc-group">{place.label}</p> : line(place, { here: here && !place.pages, first: place.first, quiet: open })}
            {open ? (
              <ul aria-label={place.label} className="kc-pages">
                {place.pages!.map((p) => <li key={p.href}>{line(p, { here: isAt(path, p.href) })}</li>)}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
