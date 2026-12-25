import type { Metadata } from "next";
import { FirstTime } from "@/components/desk/FirstTime";

export const metadata: Metadata = { title: "Use Your Start Code" };

export default function Page() {
  return <FirstTime />;
}
