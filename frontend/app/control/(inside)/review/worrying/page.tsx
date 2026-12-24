import type { Metadata } from "next";
import { WorryingMessages } from "@/components/control/Review";

export const metadata: Metadata = { title: "Worrying Messages" };

export default function Page() {
  return <WorryingMessages />;
}
