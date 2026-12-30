import { OutlineStrip } from "@/components/public/OutlineStrip";
import { PublicFooter } from "@/components/public/PublicFooter";
import { JoinProvider } from "@/components/public/join/JoinProvider";
import { PublicHeader } from "@/components/public/PublicHeader";

/** The frame a parent reads in: no Buddy, no child's tabs, nothing written to
 *  the browser. */
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2">
        Skip to the Page
      </a>
      <OutlineStrip />
      <PublicHeader />
      <main id="main" className="flex-1">
        <JoinProvider>{children}</JoinProvider>
      </main>
      <PublicFooter />
    </div>
  );
}
