import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";
import { PRODUCT_CREDIT, PRODUCT_NAME } from "@/lib/brand";
import { PAGE_GROUPS, PUBLIC_PAGES } from "@/lib/publicPages";

export function PublicFooter() {
  return (
    <footer className="on-ink bg-surface-inverse text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
        <div>
          <p className="flex items-center gap-2.5 font-display text-xl font-semibold">
            <LogoMark className="h-9 w-9" />
            {PRODUCT_NAME}
          </p>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-content-inverse-muted">{PRODUCT_CREDIT}. Maths practice at home, beside school.</p>
        </div>
        {PAGE_GROUPS.map((group) => (
          <nav key={group} aria-label={group}>
            <h2 className="font-semibold">{group}</h2>
            <ul className="mt-2">
              {PUBLIC_PAGES.filter((p) => p.group === group).map(({ href, label }) => (
                <li key={href}>
                  <Link href={href} className="inline-flex min-h-11 items-center text-sm text-content-inverse-muted underline-offset-4 hover:text-white hover:underline">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
    </footer>
  );
}
