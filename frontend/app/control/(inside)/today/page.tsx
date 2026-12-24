import type { Metadata } from "next";
import { ControlToday } from "@/components/control/ControlToday";

export const metadata: Metadata = { title: "Today" };

export default function Page() {
  return <ControlToday />;
}
