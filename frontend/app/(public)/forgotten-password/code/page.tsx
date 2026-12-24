import type { Metadata } from "next";
import { ForgottenCode } from "@/components/public/join/Forgotten";

export const metadata: Metadata = { title: "The Code for a New Password" };

export default function Page() {
  return <ForgottenCode />;
}
