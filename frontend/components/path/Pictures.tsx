"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/** The place for a picture a child can change: the picture, what it shows now,
 *  and the ways to change it in one bar. Every lesson's picture stands in it. */
function PictureFrame<T extends string | number>({
  children,
  shows,
  note,
  label,
  ways,
  chosen,
  onChoose,
}: {
  children: React.ReactNode;
  shows: string;
  note: string;
  /** What the bar is for, for a child who hears the page. */
  label: string;
  ways: { value: T; name: string }[];
  chosen: T;
  onChoose: (value: T) => void;
}) {
  return (
    <figure className="k-picture">
      {children}
      <figcaption aria-live="polite">
        <strong>{shows}</strong>
        <span>{note}</span>
      </figcaption>
      <div className="k-ways" role="group" aria-label={label}>
        {ways.map(({ value, name }) => (
          <button key={value} type="button" aria-pressed={chosen === value} onClick={() => onChoose(value)}>
            {name}
          </button>
        ))}
      </div>
    </figure>
  );
}

const CUTS = [1, 2, 3];

/** Split a strip into smaller equal pieces and watch the share stay the same. */
export function FractionPicture() {
  const [split, setSplit] = useState(1);
  const [parts, shaded] = [3 * split, 2 * split];
  return (
    <PictureFrame
      shows={`${shaded} of ${parts} pieces`}
      note={split === 1 ? "Now split every piece." : "More pieces, and the same amount shaded."}
      label="Split each piece"
      ways={[1, 2, 3, 4].map((n) => ({ value: n, name: n === 1 ? "As It Was" : `Split in ${n}` }))}
      chosen={split}
      onChoose={setSplit}
    >
      <div className="k-strip" role="img" aria-label={`A strip cut into ${parts} equal pieces, with ${shaded} shaded.`}>
        {[true, true, false].map((full, i) => (
          <span key={i} className={cn(full && "k-strip-full")}>
            {CUTS.map((cut) => (
              <i key={cut} style={{ left: `${cut < split ? (100 * cut) / split : 100}%`, transform: `scaleY(${cut < split ? 1 : 0})` }} />
            ))}
          </span>
        ))}
      </div>
    </PictureFrame>
  );
}

/** The same rectangle, seen as an edge to walk round or squares to count. */
export function AreaPicture() {
  const [view, setView] = useState<"edge" | "inside">("edge");
  const [cols, rows, size] = [5, 2, 44];
  return (
    <PictureFrame
      shows={view === "edge" ? "Perimeter: 14 cm" : "Area: 10 cm²"}
      note={view === "edge" ? "5 + 2 + 5 + 2, all the way round." : "Two rows of five squares."}
      label="What to look at"
      ways={[
        { value: "edge", name: "Around the Edge" },
        { value: "inside", name: "The Space Inside" },
      ]}
      chosen={view}
      onChoose={setView}
    >
      <svg viewBox={`-6 -6 ${cols * size + 12} ${rows * size + 12}`} role="img" aria-label="A rectangle 5 cm long and 2 cm wide, made of ten unit squares." className="k-shape">
        <defs>
          <linearGradient id="k-shape-gold" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">
            <stop offset="0" stopColor="#FFDC8C" />
            <stop offset="1" stopColor="#F7AE35" />
          </linearGradient>
        </defs>
        <rect width={cols * size} height={rows * size} rx="6" fill={view === "inside" ? "url(#k-shape-gold)" : "#FFFFFF"} />
        {Array.from({ length: cols - 1 }, (_, i) => <path key={`c${i}`} d={`M${(i + 1) * size} 0V${rows * size}`} stroke={view === "inside" ? "#3C3489" : "#CFCBF0"} strokeWidth="1.5" />)}
        {Array.from({ length: rows - 1 }, (_, i) => <path key={`r${i}`} d={`M0 ${(i + 1) * size}H${cols * size}`} stroke={view === "inside" ? "#3C3489" : "#CFCBF0"} strokeWidth="1.5" />)}
        <rect width={cols * size} height={rows * size} rx="6" fill="none" stroke={view === "edge" ? "#D06B06" : "#3C3489"} strokeWidth={view === "edge" ? 7 : 2} strokeLinejoin="round" />
      </svg>
    </PictureFrame>
  );
}
