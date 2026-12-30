import type { Metadata } from "next";
import { TalkPage } from "@/components/shell/TalkToSomeone";
import { TALK_TO_SOMEONE } from "@/lib/plain";

export const metadata: Metadata = { title: TALK_TO_SOMEONE.title };

/** For every child, with the Buddy or without: the numbers, before a word has
 *  to be written. */
export default function Page() {
  return <TalkPage />;
}
