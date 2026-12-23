import type { Metadata } from "next";

export const metadata: Metadata = { title: "Krama Buddy" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
