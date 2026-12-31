"use client";

import { useEffect, useState } from "react";

/** The parts of a long page, beside it on a wide screen. The light stands at the
 *  part being read. */
export function Contents({ of, parts }: { of: string; parts: { id: string; title: string }[] }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    let frame = 0;
    const look = () => {
      frame = 0;
      const tops = parts.map(({ id }) => document.getElementById(id)?.getBoundingClientRect().top ?? Infinity);
      // The part at the head of the window is the one being read. At the foot of
      // the page the last ones can't get there, so it is the one that was pressed,
      // if it is in view, or the last.
      const ended = window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const pressed = parts.findIndex(({ id }) => `#${id}` === window.location.hash);
      const inView = pressed >= 0 && tops[pressed]! >= 0 && tops[pressed]! < window.innerHeight;
      // A short part can stand at the head together with the one after it. The one
      // that was pressed is the one being read, until it has gone past.
      const atHead = inView && tops[pressed]! <= 160;
      setAt(ended ? (inView ? pressed : parts.length - 1) : atHead ? pressed : Math.max(0, tops.findLastIndex((top) => top <= 160)));
    };
    const soon = () => {
      frame ||= requestAnimationFrame(look);
    };
    look();
    window.addEventListener("scroll", soon, { passive: true });
    window.addEventListener("resize", soon);
    window.addEventListener("hashchange", soon);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", soon);
      window.removeEventListener("resize", soon);
      window.removeEventListener("hashchange", soon);
    };
  }, [parts]);
  return (
    <nav aria-label={`Parts of ${of}`} className="k-contents">
      <ul>
        {parts.map(({ id, title }, i) => (
          <li key={id}>
            <a href={`#${id}`} aria-current={i === at ? "true" : undefined}>
              {title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
