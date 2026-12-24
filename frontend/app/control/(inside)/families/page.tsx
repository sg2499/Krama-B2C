import type { Metadata } from "next";
import { FamilyList } from "@/components/control/Families";

export const metadata: Metadata = { title: "Families" };

export default function Page() {
  return <FamilyList />;
}
