import type { Metadata } from "next";
import { Courses } from "@/components/control/Learning";

export const metadata: Metadata = { title: "Courses" };

export default function Page() {
  return <Courses />;
}
