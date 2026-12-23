import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sunday Page" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
