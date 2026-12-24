import type { Metadata } from "next";
import { Confirm } from "@/components/public/join/Confirm";

export const metadata: Metadata = { title: "Check Your Email" };

export default function Page() {
  return <Confirm />;
}
