"use client";

import { useEffect } from "react";
import { chooseLine, fill, lineText, namesHome, type LineFacts, type Moment } from "@/lib/lines";
import { PLAIN } from "@/lib/plain";
import { useHome } from "@/lib/store";

/**
 * One line from the Buddy for this moment. The key says which moment it is
 * ("today, 23 Dec, Practise"): while the key stays the same so do the words,
 * and when it changes the Buddy finds different ones. Without the Buddy it is
 * the page's own plain sentence, or nothing, and nothing is remembered.
 */
export function useLine(moment: Moment | null, key: string, facts: LineFacts = {}): string {
  const { spoken, recent, language, speak, dangerToday, withBuddy } = useHome();
  const before = spoken[key];
  const id = !moment || !withBuddy ? null : before?.startsWith(`${moment}.`) && !(dangerToday && namesHome(before)) ? before : chooseLine(moment, recent, dangerToday);
  useEffect(() => {
    if (id && before !== id) speak(key, id);
  }, [id, before, key, speak]);
  if (moment && !withBuddy) return fill(PLAIN[moment] ?? "", facts);
  return id ? lineText(id, language, facts) : "";
}
