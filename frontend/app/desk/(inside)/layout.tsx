import { DeskGate } from "@/components/desk/Desk";

export default function InsideLayout({ children }: { children: React.ReactNode }) {
  return <DeskGate>{children}</DeskGate>;
}
