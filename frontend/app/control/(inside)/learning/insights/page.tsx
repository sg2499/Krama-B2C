import type { Metadata } from "next";
import { Insights } from "@/components/control/Learning";

export const metadata: Metadata = { title: "Insights" };

export default function Page() {
  return <Insights />;
}
