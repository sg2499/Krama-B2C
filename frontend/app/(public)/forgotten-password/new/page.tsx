import type { Metadata } from "next";
import { ForgottenNew } from "@/components/public/join/Forgotten";

export const metadata: Metadata = { title: "Choose a New Password" };

export default function Page() {
  return <ForgottenNew />;
}
