import type { Metadata } from "next";
import "@/app/control.css";

export const metadata: Metadata = {
  title: { absolute: "Krama Control", template: "%s | Krama Control" },
  description: "Where Krama looks after Krama Home.",
};

/** Krama's own side. It shares no screen with a child or a parent. */
export default function ControlLayout({ children }: { children: React.ReactNode }) {
  return children;
}
