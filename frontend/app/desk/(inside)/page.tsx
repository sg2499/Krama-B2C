import type { Metadata } from "next";
import { GoToFirstPage } from "@/components/desk/GoToFirstPage";

export const metadata: Metadata = { title: { absolute: "Krama Control" } };

export default function Page() {
  return <GoToFirstPage />;
}
