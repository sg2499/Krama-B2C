import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "No Page Here" };

/** Any other address under Control gets Control's own page, not a family’s. */
export default function Missing() {
  notFound();
}
