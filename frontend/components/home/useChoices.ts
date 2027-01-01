"use client";

import { useCallback, useEffect, useState } from "react";
import type { Refusal } from "@/lib/ask";
import type { Choices } from "@/lib/home/child";
import { useChild } from "./Home";

/** The child's own choices, asked for again when the child's day changes. */
export function useChoices() {
  const { me, call } = useChild();
  const [choices, setChoices] = useState<Choices | null>(null);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const load = useCallback(async () => {
    setRefusal(null);
    const answer = await call<Choices>("GET", "/api/child/choices");
    if (answer.ok) setChoices(answer.data);
    else setRefusal(answer.refusal);
    // The question is asked as this child, on this day, and not for anything else.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.id, me.today, me.met]);
  useEffect(() => void load(), [load]);
  return { choices, refusal, load };
}
