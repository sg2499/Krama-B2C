"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { freshJoining, type Joining } from "@/lib/join";

/**
 * What a parent has typed so far. It lives in this page's memory and nowhere
 * else: a parent can open the Privacy Notice halfway and come back to it, and a
 * reload or a closed page clears it. A password is never put in here.
 */
type Shared = {
  j: Joining;
  change: (edit: (j: Joining) => Joining) => void;
  /** A later step was opened with nothing behind it, so joining began again. */
  begunAgain: boolean;
  setBegunAgain: (yes: boolean) => void;
};

const Context = createContext<Shared | null>(null);

export function JoinProvider({ children }: { children: React.ReactNode }) {
  const [j, change] = useState(freshJoining);
  const [begunAgain, setBegunAgain] = useState(false);
  const shared = useMemo(() => ({ j, change, begunAgain, setBegunAgain }), [j, begunAgain]);
  return <Context.Provider value={shared}>{children}</Context.Provider>;
}

export function useJoin(): Shared {
  const shared = useContext(Context);
  if (!shared) throw new Error("useJoin is only for pages inside JoinProvider");
  return shared;
}
