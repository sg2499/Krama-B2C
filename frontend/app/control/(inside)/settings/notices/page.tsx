import type { Metadata } from "next";
import { Notices } from "@/components/control/PlansNotices";

export const metadata: Metadata = { title: "Notices" };

export default function Page() {
  return <Notices />;
}
