import type { Metadata } from "next";
import { PagesThatBroke } from "@/components/desk/Owner";

export const metadata: Metadata = { title: "Pages That Broke" };

export default function Page() {
  return <PagesThatBroke />;
}
