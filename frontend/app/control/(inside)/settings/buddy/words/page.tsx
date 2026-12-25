import type { Metadata } from "next";
import { BuddyWords } from "@/components/control/Words";

export const metadata: Metadata = { title: "What the Buddy Can Say" };

export default function Page() {
  return <BuddyWords />;
}
