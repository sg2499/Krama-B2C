import { ChildShell } from "@/components/shell/ChildShell";

export default function ChildLayout({ children }: { children: React.ReactNode }) {
  return <ChildShell>{children}</ChildShell>;
}
