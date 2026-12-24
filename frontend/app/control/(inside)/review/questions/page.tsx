import type { Metadata } from "next";
import { DisputedQuestions } from "@/components/control/Review";

export const metadata: Metadata = { title: "Disputed Questions" };

export default function Page() {
  return <DisputedQuestions />;
}
