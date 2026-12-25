import type { Metadata } from "next";
import { ChangeHistory } from "@/components/desk/Owner";

export const metadata: Metadata = { title: "Change History" };

export default function Page() {
  return <ChangeHistory />;
}
