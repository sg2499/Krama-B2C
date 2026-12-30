import { Phone } from "lucide-react";
import { CALLS } from "@/lib/plain";
import { cn } from "@/lib/utils";

/** The two numbers, each on a block that makes the call wherever it is pressed.
 *  A child who hears the page is told what each is for, so the blocks have no
 *  other name. */
export function Calls({ small = false }: { small?: boolean }) {
  return (
    <div role="group" aria-label="Call for Help" className={cn("k-calls", small && "k-calls-small")}>
      {CALLS.map(({ number, why }, i) => (
        <a key={number} href={`tel:${number}`} className={cn("k-dial", i === 0 && "k-dial-first")}>
          <span className="k-dial-call">
            <Phone className="h-5 w-5" aria-hidden />
            Call
          </span>
          <span className="k-dial-number">{number}</span>
          <span className="k-dial-why">{why}</span>
          {i === CALLS.length - 1 ? <span aria-hidden className="k-dial-end" /> : null}
        </a>
      ))}
    </div>
  );
}
