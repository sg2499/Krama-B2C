import type { Metadata } from "next";
import { PRODUCT_NAME } from "@/lib/brand";

// A plain title here would drop the product's name from every chapter below.
export const metadata: Metadata = { title: { default: "Learn", template: `%s | ${PRODUCT_NAME}` } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
