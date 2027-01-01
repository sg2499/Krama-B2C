import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";
import { TalkButton } from "@/components/shell/TalkToSomeone";

/** The bar at the top of every family page, signed in or not, with the button that
 *  Welcome says is on every screen. `talk` is
 *  false only on Talk to Someone itself. `children` stand at the right end. */
export function Top({ talk = true, children }: { talk?: boolean; children?: React.ReactNode }) {
  return (
    <header className="on-ink k-top k-top-over no-print sticky top-0 z-20 min-[92rem]:relative">
      <div className="k-edge flex h-(--k-head) items-center gap-4 lg:gap-6">
        <Link href="/today" className="flex min-h-11 items-center gap-2.5 rounded-xl" aria-label="Krama Home, Today">
          <LogoMark className="h-10 w-10 md:h-11 md:w-11" />
          <span className="whitespace-nowrap font-display text-[1.3125rem] font-semibold tracking-[-0.02em] lg:text-[1.5625rem]">Krama Home</span>
        </Link>
        <div className="ml-auto flex items-center gap-2.5">
          {talk ? <TalkButton fills /> : null}
          {children}
        </div>
      </div>
    </header>
  );
}
