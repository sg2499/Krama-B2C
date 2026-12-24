import type { Metadata } from "next";
import { FlaggedReplies } from "@/components/control/Review";

export const metadata: Metadata = { title: "Flagged Replies" };

export default function Page() {
  return <FlaggedReplies />;
}
