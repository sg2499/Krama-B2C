import { StoreProvider } from "@/lib/store";

/** Everything a joined child uses. The public pages sit outside it, so a
 *  parent who only reads them loads no lessons, no answers and no Buddy. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <StoreProvider>{children}</StoreProvider>;
}
