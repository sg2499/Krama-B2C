"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SlidersHorizontal, Trash2 } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { needs } from "@/lib/control/view";
import { ControlProvider, useControl } from "./ControlStore";
import { Rail, type Group } from "./Rail";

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

export function ControlFrame({ children }: { children: React.ReactNode }) {
  return (
    <ControlProvider unreadable={(startOver) => <Unreadable startOver={startOver} />}>
      <Frame>{children}</Frame>
    </ControlProvider>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return <Rail home="/control/today" homeLabel="Krama Control, Today" groups={useGroups()} strip={<Strip />}>{children}</Rail>;
}

/** Says that this is an outline, and holds the controls for walking it. */
function Strip() {
  const [open, setOpen] = useState(false);
  const { startOver } = useControl();
  const router = useRouter();
  return (
    <aside aria-label="About This Outline" className="border-b border-saffron-200 bg-saffron-100 text-saffron-900">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 text-[0.8125rem] sm:px-6 lg:px-8">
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
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col items-start justify-center px-6">
      <LogoMark className="h-16 w-16" />
      <h1 className="mt-5 font-display text-display-md font-semibold">Krama’s Record Can’t Be Read</h1>
      <p className="mt-2 leading-relaxed text-content-muted">What this browser keeps for Krama Control is damaged, so nothing is shown. The Buddy is off for everyone, because this record may have said so. Starting over clears the rest and leaves the Buddy off, for you to turn on. Anaya’s own record stays as it is.</p>
      <Button size="lg" className="mt-6" onClick={startOver}>Start Control Over</Button>
    </main>
  );
}
