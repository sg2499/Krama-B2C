import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "No Page Here" };

/** Any other address of the families' site. */
export default function Missing() {
  notFound();
}
