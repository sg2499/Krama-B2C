import type { Metadata } from "next";
import { YourSay } from "@/components/public/join/YourSay";

export const metadata: Metadata = { title: "Your Say" };

export default function Page() {
  return <YourSay />;
}
