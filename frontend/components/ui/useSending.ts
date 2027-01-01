"use client";

import { useCallback, useRef, useState } from "react";
import type { Answer, Refusal } from "@/lib/ask";

/** One thing sent at a time: a second press while the first is on its way does
 *  nothing, and an old refusal goes when a new try begins. */
export function useSending() {
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const underWay = useRef(false);
  const send = useCallback(async <T,>(asked: () => Promise<Answer<T>>): Promise<Answer<T> | null> => {
    if (underWay.current) return null;
    underWay.current = true;
    setBusy(true);
    setRefusal(null);
    const answer = await asked();
    underWay.current = false;
    setBusy(false);
    if (!answer.ok) setRefusal(answer.refusal);
    return answer;
  }, []);
  return { busy, refusal, setRefusal, send };
}
