import type { Metadata } from "next";
import { Top } from "@/components/home/Top";
import { TalkPage } from "@/components/shell/TalkToSomeone";
import { TALK_TO_SOMEONE } from "@/lib/plain";

export const metadata: Metadata = { title: TALK_TO_SOMEONE.title };

/** For anybody, signed in or not. It stands outside the gate, so it never asks who
 *  is here, and no sign-in that is over can stand in front of it. */
export default function Page() {
  return (
    <div className="k-night flex min-h-dvh flex-col">
      <Top talk={false} />
      <main id="main" className="flex flex-1 flex-col"><TalkPage /></main>
    </div>
  );
}
