import { HomeGate } from "@/components/home/Home";
import { HomeShell } from "@/components/home/Shell";

export default function InsideLayout({ children }: { children: React.ReactNode }) {
  return (
    <HomeGate>
      <HomeShell>{children}</HomeShell>
    </HomeGate>
  );
}
