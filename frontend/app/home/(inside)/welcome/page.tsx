import type { Metadata } from "next";
import { Welcome } from "@/components/home/Welcome";

export const metadata: Metadata = { title: "Your Days and Chapter" };

export default function Page() {
  return <Welcome />;
}
