import type { Metadata } from "next";
import { YourChild } from "@/components/public/join/YourChild";

export const metadata: Metadata = { title: "About Your Child" };

export default function Page() {
  return <YourChild />;
}
