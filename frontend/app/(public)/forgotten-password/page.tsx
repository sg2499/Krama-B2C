import type { Metadata } from "next";
import { ForgottenWho } from "@/components/public/join/Forgotten";

export const metadata: Metadata = { title: "Forgotten Password" };

export default function Page() {
  return <ForgottenWho />;
}
