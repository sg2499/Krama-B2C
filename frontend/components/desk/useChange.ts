"use client";

import { useState } from "react";
import { NOT_SO_FAR, type Answer } from "@/lib/desk/ask";
import { DONE_NOT_READ } from "@/lib/desk/chapter";
import { useAnswer } from "./Asking";
import { useDesk } from "./Desk";
import { useSending } from "./Parts";

/** A page that is asked for once and again after every change made on it. What it shows
 *  is always the server's, never worked out here. When the answer to a change is lost,
 *  the server is asked what became of it. */
export function usePage<T>(path: string) {
  const { call } = useDesk();
  const { answer, load } = useAnswer<T>(path);
  const [fresh, setFresh] = useState<{ path: string; page: T } | null>(null);
  const { busy, refusal, setRefusal, send } = useSending();

  /** `came`: whether a page shows that the change was made. */
  const change = async (where: string, sent: unknown, came: (page: T) => boolean): Promise<boolean> => {
    const done = await send(async (): Promise<Answer<void>> => {
      const said = await call<void>("POST", where, sent);
      const now = await call<T>("GET", path);
      if (now.ok) setFresh({ path, page: now.data });
      if (said.ok) return now.ok ? said : { ok: false, refusal: DONE_NOT_READ };
      if (said.refusal.code !== "NO_ANSWER" || !now.ok) return said;
      return came(now.data) ? { ok: true, data: undefined } : { ok: false, refusal: NOT_SO_FAR };
    });
    return done?.ok ?? false;
  };
  const page = fresh?.path === path ? fresh.page : answer?.ok ? answer.data : null;
  return { page, first: answer && !answer.ok ? answer.refusal : null, load, busy, refusal, setRefusal, change };
}
