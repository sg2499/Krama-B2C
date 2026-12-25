import type { Metadata } from "next";
import { ThePath } from "@/components/control/Learning";

export const metadata: Metadata = { title: "The Path" };

export default function Page() {
  return <ThePath />;
}
