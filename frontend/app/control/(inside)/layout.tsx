import { ControlFrame } from "@/components/control/ControlShell";

export default function InsideLayout({ children }: { children: React.ReactNode }) {
  return <ControlFrame>{children}</ControlFrame>;
}
