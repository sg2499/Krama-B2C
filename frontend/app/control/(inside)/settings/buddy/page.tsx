import type { Metadata } from "next";
import { BuddySettings } from "@/components/control/BuddySettings";

export const metadata: Metadata = { title: "Buddy" };

export default function Page() {
  return <BuddySettings />;
}
