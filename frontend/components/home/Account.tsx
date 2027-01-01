"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, LogOut } from "lucide-react";
import { TalkIcon } from "@/components/shell/TalkToSomeone";
import { TALK_TO_SOMEONE } from "@/lib/plain";
import { useChild } from "./Home";
import { SignOut } from "./SignOut";

/** The child's own account. What only a parent may do comes with the code that
 *  proves it is a parent (ship 8), and until then nothing here says it does. */
export function Account() {
  const { me } = useChild();
  const [leaving, setLeaving] = useState(false);
  return (
    <section className="k-under-top k-own">
      <div className="k-row">
        <div className="on-ink k-own-side">
          <h1 className="k-own-title">{me.firstName}’s Account</h1>
          <p className="k-own-class">{me.board} Class {me.classLevel}</p>
          <div className="k-own-part">
            <Link href="/talk-to-someone" className="k-own-talk">
              <TalkIcon className="h-7 w-7 text-saffron-200" />
              <span>
                <strong>{TALK_TO_SOMEONE.title}</strong>
                <span className="k-night-soft">When something is wrong, or you want a person.</span>
              </span>
              <ChevronRight className="h-5 w-5" aria-hidden />
            </Link>
          </div>
        </div>
        <section aria-labelledby="here" className="k-flat k-gate self-start">
          <h2 id="here" className="k-gate-title">On This Phone or Computer</h2>
          <p className="mt-2 leading-normal text-content-muted">{me.firstName} stays signed in here. If others use it too, sign out when you finish.</p>
          <ul className="k-gate-list k-gate-few">
            <li>
              <Link href="/welcome">
                <span className="min-w-0">
                  <strong>What You Chose</strong>
                  <span>Your days, your chapter at school and your tests.</span>
                </span>
                <ChevronRight className="h-5 w-5 text-content-brand" aria-hidden />
              </Link>
            </li>
            <li>
              <button type="button" onClick={() => setLeaving(true)}>
                <span className="min-w-0">
                  <strong>Sign Out</strong>
                  <span>You need your name and password to come back.</span>
                </span>
                <span />
                <LogOut className="h-5 w-5 text-content-brand" aria-hidden />
              </button>
            </li>
          </ul>
        </section>
      </div>
      <SignOut open={leaving} onClose={() => setLeaving(false)} />
    </section>
  );
}
