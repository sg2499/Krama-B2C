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
      <aside aria-label="About This Outline" className="border-b border-saffron-200 bg-saffron-100 text-saffron-900">
        <p className="mx-auto max-w-6xl px-4 py-2 text-[0.8125rem] leading-snug sm:px-6">
          <strong className="font-semibold">This is an outline.</strong> Krama Home isn’t open to families yet, and every page here is a draft.
        </p>
      </aside>
      <PublicHeader />
      <main id="main" className="flex-1">
        <JoinProvider>{children}</JoinProvider>
      </main>
      <PublicFooter />
    </div>
  );
}
