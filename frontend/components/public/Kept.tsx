import { WE_KEEP } from "@/lib/weKeep";

/** The list is written to be read as sentences. Here each reason stands beside
 *  its thing, so it begins with a capital and the comma between them goes. */
const KEPT = WE_KEEP.map(({ what, why }) => ({ what: what.replace(/,$/, ""), why: why[0]!.toUpperCase() + why.slice(1) }));

/** What Krama Home keeps, and why, side by side. The consent step and the Safety
 *  page both show this one. */
export function Kept() {
  return (
    <ul className="k-kept">
      {KEPT.map(({ what, why }) => (
        <li key={what}>
          <strong className="font-bold">{what}</strong>
          <span className="text-content-muted">{why}</span>
        </li>
      ))}
    </ul>
  );
}
