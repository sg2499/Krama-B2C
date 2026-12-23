"use client";

import { useEffect } from "react";
import { chooseLine, lineText, type LineFacts, type Moment } from "@/lib/lines";
import { useHome } from "@/lib/store";

/**
 * One line from the Buddy for this moment. The key says which moment it is
 * ("today, 23 Dec, Practise"): while the key stays the same so do the words,
 * and when it changes the Buddy finds different ones.
 */
export function useLine(moment: Moment | null, key: string, facts: LineFacts = {}): string {
  const { spoken, recent, language, speak } = useHome();
  const before = spoken[key];
  const id = !moment ? null : before?.startsWith(`${moment}.`) ? before : chooseLine(moment, recent);
  useEffect(() => {
    if (id && before !== id) speak(key, id);
  }, [id, before, key, speak]);
  return id ? lineText(id, language, facts) : "";
}
