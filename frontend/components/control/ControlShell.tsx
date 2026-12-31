"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SlidersHorizontal, Trash2 } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { placesOf } from "@/lib/control/pages";
import { needs } from "@/lib/control/view";
import { ControlProvider, useControl } from "./ControlStore";
import { Alone } from "./Look";
import { Rail } from "./Rail";

export function ControlFrame({ children }: { children: React.ReactNode }) {
  return (
    <ControlProvider unreadable={(startOver) => <Unreadable startOver={startOver} />}>
      <Frame>{children}</Frame>
    </ControlProvider>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const { view } = useControl();
  const list = needs(view);
  return <Rail home="/control/today" homeLabel="Krama Control, Today" places={placesOf((kind) => list.filter((n) => n.kind === kind).length)} strip={<Strip />}>{children}</Rail>;
}

/** Says that this is an outline, and holds the controls for walking it. */
function Strip() {
  const [open, setOpen] = useState(false);
  const { startOver } = useControl();
  const router = useRouter();
  return (
    <aside aria-label="About This Outline" className="on-ink kc-strip">
      <p>
        <span className="font-bold">Outline with invented families.</span> <span className="hidden sm:inline">Nothing leaves this browser.</span>
      </p>
      <button type="button" onClick={() => setOpen(true)}>
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
        Sample Controls
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Sample Controls" look="home">
        <div className="mt-2 grid gap-4 leading-relaxed">
          <p>Anaya’s part comes from her own screens in this browser. Flag one of the Buddy’s replies there, or report a question, and it appears here.</p>
          <a href="/today" target="_blank" rel="noopener" className="kc-link w-fit">Open Anaya’s Screens in a New Tab</a>
          <p>Starting over clears what Krama decided here, and Change History with it. Anaya’s own record stays as it is, and so does the Buddy’s switch. In the finished product nobody can clear it.</p>
          <Button variant="secondary" size="xl" fullWidth leadingIcon={<Trash2 className="h-4 w-4" />} onClick={() => {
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
    <main className="on-ink kc kc-out">
      <p className="kc-name">
        <LogoMark className="h-11 w-11" />
        Krama Control
      </p>
      <Alone title="Krama’s Record Can’t Be Read" ways={<Button size="xl" variant="gold" onClick={startOver}>Start Control Over</Button>}>
        What this browser keeps for Krama Control is damaged, so nothing is shown. The Buddy is off for everyone, because this record may have said so. Starting over clears the rest and leaves the Buddy off, for you to turn on. Anaya’s own record stays as it is.
      </Alone>
    </main>
  );
}
