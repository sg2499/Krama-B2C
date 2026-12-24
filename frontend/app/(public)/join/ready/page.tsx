import type { Metadata } from "next";
import { Ready } from "@/components/public/join/Ready";

export const metadata: Metadata = { title: "The Account Is Ready" };

export default function Page() {
  return <Ready />;
}
