import Link from "next/link";
import { PRODUCT_CREDIT, PRODUCT_NAME } from "@/lib/brand";
import { PUBLIC_PAGES } from "@/lib/publicPages";

export function PublicFooter() {
  return (
    <footer className="no-print on-ink k-edge bg-[#120e2b] text-white">
      <div className="grid gap-x-12 gap-y-4 border-t border-white/16 py-7 text-[0.9375rem] lg:grid-cols-[auto_minmax(0,1fr)]">
        <p className="flex min-h-11 items-center text-content-inverse-muted">{`${PRODUCT_NAME}. ${PRODUCT_CREDIT}.`}</p>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-7 lg:justify-end">
            {PUBLIC_PAGES.map(({ href, label }) => (
              <li key={href}>
                <Link href={href} className="inline-flex min-h-11 items-center text-content-inverse-muted underline-offset-4 hover:text-white hover:underline">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
