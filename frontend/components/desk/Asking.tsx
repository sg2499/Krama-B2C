"use client";

import { useCallback, useEffect, useState } from "react";
import { Alone } from "@/components/control/Look";
import { Button } from "@/components/ui/Button";
import type { Answer, Refusal } from "@/lib/desk/ask";
import { rolesSaid, seesCourses } from "@/lib/desk/staff";
import { useDesk } from "./Desk";
import { Refused } from "./Parts";

/** Asks once when the page opens. Pressing Try Again asks once more. */
export function useAnswer<T>(path: string) {
  const { call } = useDesk();
  const [answer, setAnswer] = useState<Answer<T> | null>(null);
  const load = useCallback(async () => {
    setAnswer(null);
    setAnswer(await call<T>("GET", path));
  }, [call, path]);
  useEffect(() => {
    let left = false;
    void call<T>("GET", path).then((a) => {
      if (!left) setAnswer(a);
    });
    return () => {
      left = true;
    };
    // Once for each page. `call` is made new when somebody signs in again, and
    // that is no reason to ask for the same list twice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  return { answer, load };
}

/** The questions, for those who may see them. The server refuses the others anyway. */
export function OnlyReviewers({ children }: { children: React.ReactNode }) {
  const { me } = useDesk();
  if (seesCourses(me)) return children;
  return <Alone title="Only for an Owner or an Academic Reviewer">Your role is {rolesSaid(me.roles)}. Ask an Owner if you need something on this page.</Alone>;
}

export function Waiting({ refusal, load }: { refusal: Refusal | null; load: () => void }) {
  if (!refusal) return <p role="status" className="kc-soft pt-7">Asking the server</p>;
  return (
    <div className="grid justify-items-start gap-4 pt-7">
      <Refused refusal={refusal} />
      {refusal.code === "NOT_YOURS" ? null : <Button variant="secondary" size="desk" onClick={load}>Try Again</Button>}
    </div>
  );
}
