"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, SlidersHorizontal, Trash2 } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { needs } from "@/lib/control/view";
import { cn } from "@/lib/utils";
import { ControlProvider, useControl } from "./ControlStore";

type Place = { href: string; label: string; count?: number };
type Group = { name?: string; places: Place[] };

function useGroups(): Group[] {
  const { view } = useControl();
  const open = (kind: string) => needs(view).filter((n) => n.kind === kind).length;
  return [
    { places: [{ href: "/control/today", label: "Today" }] },
    {
      name: "To Review",
      places: [
        { href: "/control/review/worrying", label: "Worrying Messages", count: open("worry") },
        { href: "/control/review/replies", label: "Flagged Replies", count: open("reply") },
        { href: "/control/review/questions", label: "Disputed Questions", count: open("dispute") },
      ],
    },
    { places: [{ href: "/control/families", label: "Families", count: open("waiting") }] },
    {
      name: "Learning",
      places: [
        { href: "/control/learning/courses", label: "Courses" },
        { href: "/control/learning/path", label: "The Path" },
        { href: "/control/learning/insights", label: "Insights" },
      ],
    },
    {
      name: "Settings",
      places: [
        { href: "/control/settings/buddy", label: "Buddy" },
        { href: "/control/settings/plans", label: "Plans" },
        { href: "/control/settings/notices", label: "Notices" },
        { href: "/control/history", label: "Change History" },
      ],
    },
  ];
}

/** Krama Control's own frame. The dark rail is on no other page, so it can't be
 *  taken for a child's or a parent's. */
export function ControlFrame({ children }: { children: React.ReactNode }) {
  return (
    <ControlProvider unreadable={(startOver) => <Unreadable startOver={startOver} />}>
      <Frame>{children}</Frame>
    </ControlProvider>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const [menu, setMenu] = useState(false);
  return (
    <div className="flex min-h-dvh flex-col bg-ink-50 lg:pl-64">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2">
        Skip to the Page
      </a>
      <aside aria-label="Krama Control" className="on-ink fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-y-auto bg-brand-950 px-3 py-5 text-white lg:flex">
        <Name className="px-3" />
        <nav aria-label="Main" className="mt-7">
          <Places dark />
        </nav>
      </aside>
      <header className="on-ink sticky top-0 z-20 flex h-16 items-center justify-between gap-3 bg-brand-950 px-4 text-white sm:px-6 lg:hidden">
        <Name />
        <button type="button" onClick={() => setMenu(true)} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 px-4 text-sm font-semibold hover:bg-white/10">
          <Menu className="h-4 w-4" aria-hidden />
          Menu
        </button>
      </header>
      <Strip />
      <main id="main" className="mx-auto w-full max-w-4xl flex-1 px-4 pb-16 pt-7 sm:px-6 lg:px-8 lg:pt-10">
        {children}
      </main>
      <Modal open={menu} onClose={() => setMenu(false)} title="Krama Control" size="sm">
        <nav aria-label="Main">
          <Places onGo={() => setMenu(false)} />
        </nav>
      </Modal>
    </div>
  );
}

function Name({ className }: { className?: string }) {
  return (
    <Link href="/control/today" className={cn("flex min-h-11 items-center gap-2.5 rounded-xl", className)} aria-label="Krama Control, Today">
      <LogoMark className="h-9 w-9" />
      <span className="whitespace-nowrap font-display text-xl font-semibold tracking-tight">Krama Control</span>
    </Link>
  );
}

function Places({ dark = false, onGo }: { dark?: boolean; onGo?: () => void }) {
  const path = usePathname();
  const groups = useGroups();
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

/** Says that this is an outline, and holds the controls for walking it. */
function Strip() {
  const [open, setOpen] = useState(false);
  const { startOver } = useControl();
  const router = useRouter();
  return (
    <aside aria-label="About This Outline" className="border-b border-saffron-200 bg-saffron-100 text-saffron-900">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 text-[0.8125rem] sm:px-6 lg:px-8">
        <p className="py-1.5">
          <span className="font-semibold">Outline with invented families.</span> <span className="hidden sm:inline">Nothing leaves this browser.</span>
        </p>
        <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-2.5 font-semibold underline decoration-saffron-400 underline-offset-4 hover:bg-saffron-200/60">
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
          Sample Controls
        </button>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Sample Controls" size="sm">
        <div className="grid gap-4 leading-relaxed">
          <p>Anaya’s part comes from her own screens in this browser. Flag one of the Buddy’s replies there, or report a question, and it appears here.</p>
          <a href="/today" target="_blank" rel="noopener" className="inline-flex min-h-11 w-fit items-center font-semibold text-content-brand underline underline-offset-4">Open Anaya’s Screens in a New Tab</a>
          <p>Starting over clears what Krama decided here, and Change History with it. Anaya’s own record stays as it is, and so does the Buddy’s switch. In the finished product nobody can clear it.</p>
          <Button variant="secondary" fullWidth leadingIcon={<Trash2 className="h-4 w-4" />} onClick={() => {
            startOver();
            setOpen(false);
            router.push("/control/today");
          }}>
            Start Control Over
          </Button>
        </div>
      </Modal>
    </aside>
  );
}

function Unreadable({ startOver }: { startOver: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center px-6">
      <LogoMark className="h-16 w-16" />
      <h1 className="mt-5 font-display text-display-md font-semibold">Krama’s Record Can’t Be Read</h1>
      <p className="mt-2 leading-relaxed text-content-muted">What this browser keeps for Krama Control is damaged, so nothing is shown. The Buddy is off for everyone, because this record may have said so. Starting over clears the rest and leaves the Buddy off, for you to turn on. Anaya’s own record stays as it is.</p>
      <Button size="lg" className="mt-6" onClick={startOver}>Start Control Over</Button>
    </main>
  );
}
