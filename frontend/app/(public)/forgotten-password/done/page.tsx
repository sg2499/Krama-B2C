import type { Metadata } from "next";
import { ForgottenDone } from "@/components/public/join/Forgotten";

export const metadata: Metadata = { title: "The New Password Is Set" };

export default function Page() {
  return <ForgottenDone />;
}
