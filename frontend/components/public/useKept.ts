"use client";

import { useMemo, useSyncExternalStore } from "react";
import { KEPT_KEY, parseKept, type Kept } from "@/lib/kept";

function read(): string | null {
  try {
    return window.localStorage.getItem(KEPT_KEY);
  } catch {
    return null; // Storage is blocked: the page reads as it would for anyone new.
  }
}

function listen(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

/** What this browser already holds, read and never written. */
export function useKept(): Kept {
  const raw = useSyncExternalStore(listen, read, () => null);
  return useMemo(() => parseKept(raw), [raw]);
}
