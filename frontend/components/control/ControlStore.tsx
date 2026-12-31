"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import type { Day } from "@/lib/dates";
import { freshControl, parseControl, startAgain, type Control, type Entry } from "@/lib/control/record";
import { look, type View } from "@/lib/control/view";
import { CONTROL_KEY } from "@/lib/forEveryone";
import { KEPT_KEY } from "@/lib/kept";

/**
 * Krama's own record in this browser, beside the child's. This is the only
 * file of Control's that touches what a browser keeps: it writes Krama's and
 * only reads the child's. In H6 the same actions call the server, which checks
 * each one again.
 */
const NOT_YET = "not read yet";
const listeners = new Set<() => void>();
/** Used only when this browser keeps nothing. */
let held: string | null = null;

function read(key: string): string | null | undefined {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return undefined;
  }
}
const readOwn = (): string | null => held ?? read(CONTROL_KEY) ?? null;
const readChild = () => read(KEPT_KEY);

function write(control: Control) {
  const raw = JSON.stringify(control);
  try {
    window.localStorage.setItem(CONTROL_KEY, raw);
    held = null;
  } catch {
    held = raw;
  }
  for (const tell of listeners) tell();
}

function listen(tell: () => void) {
  listeners.add(tell);
  window.addEventListener("storage", tell);
  // A page brought back by the Back button was asleep, and heard nothing.
  window.addEventListener("pageshow", tell);
  return () => {
    listeners.delete(tell);
    window.removeEventListener("storage", tell);
    window.removeEventListener("pageshow", tell);
  };
}

type Store = {
  control: Control;
  view: View;
  /** Makes one change and returns its entry, or null when nothing changed. It
   *  starts from what is kept now, so a second tab's work is never lost. */
  act: (change: (c: Control, today: Day) => Control) => Entry | null;
  startOver: () => void;
};
const Context = createContext<Store | null>(null);

export function ControlProvider({ children, unreadable }: { children: React.ReactNode; unreadable: (startOver: () => void) => React.ReactNode }) {
  const ownRaw = useSyncExternalStore(listen, readOwn, () => NOT_YET);
  const childRaw = useSyncExternalStore(listen, readChild, () => NOT_YET);
  const control = useMemo(() => (ownRaw === NOT_YET ? null : parseControl(ownRaw)), [ownRaw]);
  const view = useMemo(() => (control && childRaw !== NOT_YET ? look(childRaw, control) : null), [childRaw, control]);
  const today = view?.today;
  const act = useCallback<Store["act"]>(
    (change) => {
      const now = parseControl(readOwn());
      if (!now || !today) return null;
      const next = change(now, today);
      if (next === now) return null;
      write(next);
      return next.entries.at(-1)!;
    },
    [today],
  );
  const startOver = useCallback(() => {
    const now = parseControl(readOwn());
    write(startAgain(now, look(readChild(), now ?? freshControl()).today));
  }, []);
  const store = useMemo(() => (control && view ? { control, view, act, startOver } : null), [control, view, act, startOver]);

  if (ownRaw === NOT_YET)
    return (
      <div className="flex min-h-dvh items-center justify-center bg-brand-950 p-6" role="status">
        <p className="font-display text-xl text-white/85">Opening Krama Control</p>
      </div>
    );
  if (!store) return unreadable(startOver);
  return <Context.Provider value={store}>{children}</Context.Provider>;
}

export function useControl(): Store {
  const store = useContext(Context);
  if (!store) throw new Error("useControl is only for pages inside ControlProvider");
  return store;
}
