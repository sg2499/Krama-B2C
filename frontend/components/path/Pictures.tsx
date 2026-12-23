"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/** Split a strip into smaller equal pieces and watch the share stay the same. */
export function FractionPicture() {
  const [split, setSplit] = useState(1);
  const [parts, shaded] = [3 * split, 2 * split];
  return (
    <figure className="paper-grid rounded-3xl border border-line bg-surface p-4 sm:p-6">
      <div className="flex h-20 overflow-hidden rounded-xl border-2 border-brand-700 sm:h-24" role="img" aria-label={`A strip cut into ${parts} equal pieces, with ${shaded} shaded.`}>
        {Array.from({ length: parts }, (_, i) => (
          <span
            key={i}
            className={cn(
              "flex-1 transition-colors duration-300",
              i < shaded ? "bg-saffron-300" : "bg-surface",
              i > 0 && (i % split === 0 ? "border-l-2 border-brand-700" : "border-l-2 border-dashed border-brand-400"),
            )}
          />
        ))}
      </div>
      <figcaption className="mt-4 text-center" aria-live="polite">
        <span className="font-display text-2xl font-semibold tabular-nums">
          {shaded} of {parts} pieces
        </span>
        <span className="mt-1 block text-content-muted">{split === 1 ? "Now split every piece." : "More pieces, and the same amount shaded."}</span>
      </figcaption>
      <div className="mt-4 flex flex-wrap justify-center gap-2" role="group" aria-label="Split each piece">
        {[1, 2, 3, 4].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={split === n}
            onClick={() => setSplit(n)}
            className={cn(
              "min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors",
              split === n ? "border-brand-700 bg-brand-700 text-white" : "border-line-strong bg-surface text-content hover:border-brand-400",
            )}
          >
            {n === 1 ? "As It Was" : `Split in ${n}`}
          </button>
        ))}
      </div>
    </figure>
  );
}

/** The same rectangle, seen as an edge to walk round or squares to count. */
export function AreaPicture() {
  const [view, setView] = useState<"edge" | "inside">("edge");
  const [cols, rows, size] = [5, 2, 44];
  return (
    <figure className="paper-grid rounded-3xl border border-line bg-surface p-4 sm:p-6">
      <svg viewBox={`-12 -12 ${cols * size + 24} ${rows * size + 24}`} role="img" aria-label="A rectangle 5 cm long and 2 cm wide, made of ten unit squares." className="mx-auto w-full max-w-sm">
        {Array.from({ length: cols * rows }, (_, i) => (
          <rect
            key={i}
            x={(i % cols) * size}
            y={Math.floor(i / cols) * size}
            width={size}
            height={size}
            fill={view === "inside" ? "#FBC559" : "#FFFFFF"}
            stroke={view === "inside" ? "#3C3489" : "#CFCBF0"}
            strokeWidth="1.5"
          />
        ))}
        <rect width={cols * size} height={rows * size} fill="none" stroke={view === "edge" ? "#D06B06" : "#3C3489"} strokeWidth={view === "edge" ? 7 : 2} strokeLinejoin="round" />
      </svg>
      <figcaption className="mt-4 text-center" aria-live="polite">
        <span className="font-display text-2xl font-semibold">{view === "edge" ? "Perimeter: 14 cm" : "Area: 10 cm²"}</span>
        <span className="mt-1 block text-content-muted">{view === "edge" ? "5 + 2 + 5 + 2, all the way round." : "Two rows of five squares."}</span>
      </figcaption>
      <div className="mt-4 flex flex-wrap justify-center gap-2" role="group" aria-label="What to look at">
        {(["edge", "inside"] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setView(v)}
            className={cn(
              "min-h-11 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors",
              view === v ? "border-brand-700 bg-brand-700 text-white" : "border-line-strong bg-surface hover:border-brand-400",
            )}
          >
            {v === "edge" ? "Around the Edge" : "The Space Inside"}
          </button>
        ))}
      </div>
    </figure>
  );
}
