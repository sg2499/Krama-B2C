"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/Button";
import type { Answer } from "@/lib/ask";
import type { Me } from "@/lib/home/child";
import { ask, isOtherChild, isSignedOut } from "@/lib/home/ask";
import { Stopped, SignIn } from "./SignIn";
import { Top } from "./Top";

type Child = {
  me: Me;
  /** The page is waiting under the sign-in. */
  covered: boolean;
  /** Asks the server something, as the child this page was opened for. If the
   *  sign-in is over, the page waits under it, and the same question is asked again
   *  once the same child is back (W5). Another child never gets it (W6). */
  call: <T>(method: "GET" | "POST", path: string, body?: unknown) => Promise<Answer<T>>;
  refresh: () => Promise<void>;
  /** Signs this phone out, and leaves nothing of the child's on it. */
  signOut: () => Promise<Answer<void>>;
};
const Context = createContext<Child | null>(null);
export function useChild(): Child {
  const child = useContext(Context);
  if (!child) throw new Error("useChild is only for pages a child has signed in to");
  return child;
}

type Now = { is: "opening" } | { is: "in" } | { is: "out"; why: string | null } | { is: "other" } | { is: "lost"; said: string };

/** Who is signed in, asked once when the page opens. Until there is an answer, and
 *  whenever the sign-in is over, nothing of the child's shows. */
export function HomeGate({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [now, setNow] = useState<Now>({ is: "opening" });
  /** The child this page was opened for, from the first answer on. */
  const mine = useRef<string | null>(null);
  /** What waits for the same child to be back. */
  const waiting = useRef<(() => void)[]>([]);
  const cameFrom = useRef<HTMLElement | null>(null);

  /** A whole new load for the next child. What is on the page goes first: a browser
   *  keeps a page whole and shows it again on Back, without asking anybody. */
  const openAfresh = useCallback((to: "/today" | "/sign-in") => {
    mine.current = null;
    waiting.current = [];
    flushSync(() => {
      setMe(null);
      setNow({ is: "opening" });
    });
    window.location.assign(to);
  }, []);
  const cover = useCallback((next: Now) => {
    // Only what was held while the page was open: later it is a box of the sign-in.
    if (!cameFrom.current && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) cameFrom.current = document.activeElement;
    setNow(next);
  }, []);
  const open = useCallback(
    (who: Me) => {
      if (mine.current && mine.current !== who.id) return cover({ is: "other" });
      mine.current = who.id;
      setMe(who);
      setNow({ is: "in" });
      for (const go of waiting.current.splice(0)) go();
    },
    [cover],
  );
  const refresh = useCallback(async () => {
    const answer = await ask<Me>(null, "GET", "/api/child/me");
    if (answer.ok) return open(answer.data);
    const { code, message } = answer.refusal;
    // Never signed in here: there is nothing to explain.
    if (isSignedOut(answer.refusal)) return cover({ is: "out", why: code === "SIGNED_OUT" && !mine.current ? null : message });
    // The server can't be reached. That is no reason to cover a page that is open.
    setNow((was) => (was.is === "opening" || was.is === "lost" ? { is: "lost", said: message } : was));
  }, [cover, open]);

  useEffect(() => {
    void refresh();
    // A phone that slept: another day may have begun, or another child signed in.
    const back = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    // Back to a page the browser had kept: nothing shows until the server has said
    // who is here. Another tab may have signed this child out meanwhile.
    const kept = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      flushSync(() => setNow({ is: "opening" }));
      void refresh();
    };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("pageshow", kept);
    return () => {
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("pageshow", kept);
    };
  }, [refresh]);
  useEffect(() => {
    if (now.is !== "in") return;
    if (cameFrom.current?.isConnected) cameFrom.current.focus();
    cameFrom.current = null;
  }, [now]);

  const child = useMemo<Child | null>(
    () =>
      me && {
        me,
        covered: now.is !== "in",
        refresh,
        call: async <T,>(...asked: ["GET" | "POST", string, unknown?]) => {
          for (;;) {
            const answer = await ask<T>(me.id, ...asked);
            if (answer.ok) return answer;
            if (isOtherChild(answer.refusal)) cover({ is: "other" });
            // Only a question the server refused is asked again, never one whose answer was lost.
            if (!isSignedOut(answer.refusal)) return answer;
            cover({ is: "out", why: answer.refusal.message });
            await new Promise<void>((go) => waiting.current.push(go));
          }
        },
        signOut: async () => {
          const answer = await ask<void>(me.id, "POST", "/api/child/sign-out");
          if (answer.ok || isSignedOut(answer.refusal)) openAfresh("/sign-in");
          else if (isOtherChild(answer.refusal)) cover({ is: "other" });
          return answer;
        },
      },
    [me, now.is, refresh, cover, openAfresh],
  );

  return (
    <>
      {now.is === "opening" ? (
        <div className="k-night flex min-h-dvh flex-col">
          <Top />
          <p role="status" className="m-auto p-6 font-display text-xl text-white/85">Opening Krama Home</p>
        </div>
      ) : null}
      {child ? (
        <div hidden={now.is !== "in"}>
          <Context.Provider value={child}>{children}</Context.Provider>
        </div>
      ) : null}
      {now.is === "out" ? (
        <SignIn
          why={now.why}
          waits={me !== null}
          onIn={(who) => {
            if (mine.current && mine.current !== who.id) openAfresh("/today");
            else open(who);
          }}
        />
      ) : null}
      {now.is === "other" ? (
        <Stopped title="Somebody Else Is Signed In" line="Another child signed in here after this page was opened, so this page has stopped." say={["One child", "at a time."]}>
          <Button size="xl" fullWidth onClick={() => openAfresh("/today")}>Open Krama Home Again</Button>
        </Stopped>
      ) : null}
      {now.is === "lost" ? (
        <Stopped title="Krama Home Didn’t Open" line={now.said} say={["Something got", "in the way."]}>
          <Button size="xl" fullWidth onClick={() => void refresh()}>Try Again</Button>
        </Stopped>
      ) : null}
    </>
  );
}
