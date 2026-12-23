"use client";

import { useEffect } from "react";
import { chooseLine, lineText, namesHome, type LineFacts, type Moment } from "@/lib/lines";
import { useHome } from "@/lib/store";

/**
 * One line from the Buddy for this moment. The key says which moment it is
 * ("today, 23 Dec, Practise"): while the key stays the same so do the words,
 * and when it changes the Buddy finds different ones.
 */
export function useLine(moment: Moment | null, key: string, facts: LineFacts = {}): string {
  const { spoken, recent, language, speak, dangerToday } = useHome();
  const before = spoken[key];
  const id = !moment ? null : before?.startsWith(`${moment}.`) && !(dangerToday && namesHome(before)) ? before : chooseLine(moment, recent, dangerToday);
  useEffect(() => {
    if (id && before !== id) speak(key, id);
  }, [id, before, key, speak]);
  return id ? lineText(id, language, facts) : "";
}
