"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useChild } from "./Home";
import { TestStrip } from "./TestStrip";
import { Top } from "./Top";

/** Around every page a child has signed in to. Until the first questions are
 *  answered, they come first. */
export function HomeShell({ children }: { children: React.ReactNode }) {
  const { me } = useChild();
  const path = usePathname();
  const router = useRouter();
  const go = !me.met && path !== "/welcome" ? "/welcome" : path === "/sign-in" ? "/today" : null;
  useEffect(() => {
    if (go) router.replace(go);
  }, [go, router]);
  if (go) return null;
  return (
    <div className="k-night flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2">
        Skip to the Page
      </a>
      {me.isTest ? <TestStrip /> : null}
      <Top>
        {me.met ? (
          <Link
            href="/account"
            aria-label={`${me.firstName}’s Account`}
            aria-current={path === "/account" ? "page" : undefined}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/35 bg-white/10 font-display text-lg font-semibold text-white hover:bg-white/20 aria-[current=page]:border-2 aria-[current=page]:border-saffron-400 aria-[current=page]:text-saffron-200"
          >
            {[...me.firstName][0]}
          </Link>
        ) : null}
      </Top>
      <main id="main" className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}
