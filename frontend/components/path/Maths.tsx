import { Fragment } from "react";

const FRACTION = /((?:\b\d{1,4}|\([^()/]*\d[^()/]*\))\/(?:\d{1,4}\b|\([^()/]*\d[^()/]*\)))/g;
/** An equation of fractions, or a number and its unit: never split over two lines. */
const KEEP = /((?:\d{1,4}|\([^()/]*\d[^()/]*\))\/(?:\d{1,4}|\([^()/]*\d[^()/]*\))(?:\s*=\s*\d{1,4}\/\d{1,4})+[.,?]?|\b\d+ (?:cm²|cm|m²|m)(?![a-z]))/g;

/** Writes 3/4, or (3 × 3)/(5 × 3), as a stacked fraction, the way a textbook does.
 *  Everything else is left exactly as written. */
export function Maths({ children }: { children: string }) {
  return (
    <>
      {children.split(KEEP).map((part, index) =>
        index % 2 ? (
          <span key={index} className="whitespace-nowrap">
            <Fractions>{part}</Fractions>
          </span>
        ) : (
          <Fractions key={index}>{part}</Fractions>
        ),
      )}
    </>
  );
}

function Fractions({ children }: { children: string }) {
  return (
    <>
      {children.split(FRACTION).map((part, index) => {
        const match = /^\(?([^()/]+)\)?\/\(?([^()/]+)\)?$/.exec(index % 2 ? part : "");
        if (!match) return <Fragment key={index}>{part}</Fragment>;
        return (
          <span key={index} className="mx-0.5 inline-block text-center align-middle text-[0.86em] font-semibold leading-[1.15] tabular-nums">
            <span className="sr-only">{`${match[1]} over ${match[2]}`}</span>
            <span aria-hidden className="block border-b-[1.5px] border-current px-1">{match[1]}</span>
            <span aria-hidden className="block px-1">{match[2]}</span>
          </span>
        );
      })}
    </>
  );
}
