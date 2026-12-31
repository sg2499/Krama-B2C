import type { Metadata } from "next";
import "@/app/control.css";

export const metadata: Metadata = {
  title: { absolute: "Krama Control", template: "%s | Krama Control" },
  description: "Where Krama looks after Krama Home.",
};

/** Krama Control, the real one: every page here has the server behind it. The
 *  outline's is at /control, on another address (addresses.mjs). */
export default function DeskLayout({ children }: { children: React.ReactNode }) {
  return children;
}
