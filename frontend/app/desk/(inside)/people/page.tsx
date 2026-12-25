import type { Metadata } from "next";
import { People } from "@/components/desk/Owner";

export const metadata: Metadata = { title: "People at Krama" };

export default function Page() {
  return <People />;
}
