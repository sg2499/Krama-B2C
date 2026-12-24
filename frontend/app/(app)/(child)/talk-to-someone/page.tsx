import type { Metadata } from "next";
import { PageTitle } from "@/components/shell/ChildShell";
import { TalkWords } from "@/components/shell/TalkToSomeone";
import { TALK_TO_SOMEONE } from "@/lib/plain";

export const metadata: Metadata = { title: TALK_TO_SOMEONE.title };

/** For every child, with the Buddy or without: the numbers, before a word has
 *  to be written. */
export default function TalkToSomeonePage() {
  return (
    <div className="mx-auto max-w-xl">
      <PageTitle title={TALK_TO_SOMEONE.title} />
      <TalkWords className="sm:text-lg" />
    </div>
  );
}
