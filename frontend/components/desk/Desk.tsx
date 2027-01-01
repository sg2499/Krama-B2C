"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { LogOut } from "lucide-react";
import { Rail } from "@/components/control/Rail";
import { Button } from "@/components/ui/Button";
import { ask, isSignedOut, type Answer } from "@/lib/desk/ask";
import { placesFor, rolesSaid, secondsLeft, type Me } from "@/lib/desk/staff";
import { Outside } from "./Parts";
import { SignIn } from "./SignIn";

type Desk = {
  me: Me;
  /** Asks the server something. If the answer is that nobody is signed in, the
   *  page is covered, and what was typed on it stays under the cover (W5). */
  call: <T>(...asked: Parameters<typeof ask>) => Promise<Answer<T>>;
  /** Asks again who is signed in, after something about it has changed. */
  refresh: () => Promise<void>;
  signOut: () => Promise<Answer<void>>;
};
const Context = createContext<Desk | null>(null);
export function useDesk(): Desk {
  const desk = useContext(Context);
  if (!desk) throw new Error("useDesk is only for pages inside the desk");
  return desk;
}

type Now = { is: "opening" } | { is: "in" } | { is: "out"; why: string | null } | { is: "lost"; said: string };

/** Who is signed in, asked once when the page opens. Until there is an answer,
 *  and whenever the sign-in is over, nothing of Krama Control shows. */
export function DeskGate({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [now, setNow] = useState<Now>({ is: "opening" });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** When twelve hours are up, and when the page has to be covered, by this
   *  computer's clock. */
  const ends = useRef(0);
  /** How long it may go without use, as the server says. */
  const idle = useRef(0);
  const covers = useRef(0);
  const cameFrom = useRef<HTMLElement | null>(null);
  const check = useRef<() => Promise<void>>(undefined);

  const coverIn = useCallback((seconds: number) => {
    clearTimeout(timer.current);
    covers.current = Date.now() + seconds * 1000;
    // Another tab may have been at work meanwhile, so it asks before it covers.
    timer.current = setTimeout(() => void check.current?.(), seconds * 1000 + 500);
  }, []);
  const cover = useCallback((why: string | null) => {
    clearTimeout(timer.current);
    covers.current = 0;
    if (document.activeElement instanceof HTMLElement) cameFrom.current = document.activeElement;
    setNow({ is: "out", why });
  }, []);
  const open = useCallback(
    (who: Me) => {
      ends.current = Date.now() + who.endsInSeconds * 1000;
      idle.current = who.idleAfterSeconds;
      setMe(who);
      setNow({ is: "in" });
      coverIn(secondsLeft(who));
    },
    [coverIn],
  );
  const refresh = useCallback(async () => {
    const answer = await ask<Me>("GET", "/api/staff/me");
    if (answer.ok) return open(answer.data);
    const { code, message } = answer.refusal;
    // Never signed in here: there is nothing to explain.
    if (isSignedOut(answer.refusal)) return cover(code === "SIGNED_OUT" ? null : message);
    // The server can't be reached. That is no reason to cover a page before its
    // time, and once its time is up it is covered all the same.
    if (Date.now() >= covers.current) setNow((was) => (was.is === "out" ? was : { is: "lost", said: message }));
  }, [cover, open]);

  useEffect(() => {
    check.current = refresh;
    void refresh();
    // A laptop that was closed, or a tab nobody looked at: its timer slept too.
    const back = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", back);
    return () => {
      document.removeEventListener("visibilitychange", back);
      clearTimeout(timer.current);
    };
  }, [refresh]);
  useEffect(() => {
    if (now.is === "in" && cameFrom.current?.isConnected) cameFrom.current.focus();
    cameFrom.current = now.is === "in" ? null : cameFrom.current;
  }, [now]);

  const desk = useMemo<Desk | null>(
    () =>
      me && {
        me,
        refresh,
        call: async <T,>(...asked: Parameters<typeof ask>) => {
          const answer = await ask<T>(...asked);
          if (answer.ok) coverIn(Math.max(0, Math.min(idle.current, (ends.current - Date.now()) / 1000)));
          else if (isSignedOut(answer.refusal)) cover(answer.refusal.message);
          return answer;
        },
        signOut: async () => {
          const answer = await ask<void>("POST", "/api/staff/sign-out");
          if (answer.ok || isSignedOut(answer.refusal)) {
            // On purpose, so nothing is kept under the cover for the next person.
            setMe(null);
            cover("You are signed out on this device.");
          }
          return answer;
        },
      },
    [me, refresh, coverIn, cover],
  );

  return (
    <>
      {now.is === "opening" ? (
        <div className="flex min-h-dvh items-center justify-center bg-brand-950 p-6" role="status">
          <p className="font-display text-xl text-white/85">Opening Krama Control</p>
        </div>
      ) : null}
      {desk ? (
        <div hidden={now.is !== "in"}>
          <Context.Provider value={desk}>
            <DeskFrame covered={now.is !== "in"}>{children}</DeskFrame>
          </Context.Provider>
        </div>
      ) : null}
      {now.is === "lost" ? (
        <Outside title="Krama Control Didn’t Open" line={now.said}>
          <Button size="lg" onClick={() => void refresh()}>Try Again</Button>
        </Outside>
      ) : null}
      {now.is === "out" ? (
        <SignIn
          why={now.why}
          onIn={(who) => {
            // Somebody else must not find the last person's page under the cover (W6).
            // A whole new load, so that nothing of it is left in memory either.
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            if (me && me.signInName !== who.signInName) window.location.assign("/desk");
            else open(who);
          }}
        />
      ) : null}
    </>
  );
}

function DeskFrame({ covered, children }: { covered: boolean; children: React.ReactNode }) {
  const { me, signOut } = useDesk();
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <Rail
      home="/desk"
      homeLabel="Krama Control, First Page"
      places={placesFor(me)}
      closed={covered}
      foot={
        <>
          <p className="font-bold [overflow-wrap:anywhere]">{me.name}</p>
          <p className="kc-foot-line">{rolesSaid(me.roles)}</p>
          <button
            type="button"
            onClick={async () => {
              setFailed(null);
              const answer = await signOut();
              if (!answer.ok) setFailed(answer.refusal.message);
            }}
          >
            <LogOut className="h-4 w-4" aria-hidden />
            Sign Out
          </button>
          <p role="alert" className="text-sm leading-relaxed text-saffron-200 empty:hidden">{failed}</p>
        </>
      }
    >
      {children}
    </Rail>
  );
}
