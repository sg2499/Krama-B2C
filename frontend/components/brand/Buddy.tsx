import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Krama Buddy: the gold step of the Krama staircase, with a face. Drawn from
 * the same three faces as the step in the logo.
 *   ready    eyes open       thinking  eyes up
 *   proud    eyes smiling    waiting   eyes closed, while a check is on
 */
export type BuddyMood = "ready" | "thinking" | "proud" | "waiting";

export function BuddyFace({ mood = "ready", className }: { mood?: BuddyMood; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const eye = (x: number, y: number) => {
    if (mood === "waiting") return <path d={`M${x - 3.4} ${y}q3.4 2.6 6.8 0`} />;
    if (mood === "proud") return <path d={`M${x - 3.6} ${y + 1.4}q3.6 -5 7.2 0`} />;
    return null;
  };
  const open = mood === "ready" || mood === "thinking";
  const lift = mood === "thinking" ? -1.6 : 0;
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={cn("h-12 w-12 shrink-0", className)}>
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFF6D8" />
          <stop offset="1" stopColor="#FBC559" />
        </linearGradient>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FBB53F" />
          <stop offset="1" stopColor="#EE8A12" />
        </linearGradient>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D9730B" />
          <stop offset="1" stopColor="#9A4A08" />
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="58" rx="20" ry="3.4" fill="#26215C" opacity="0.12" />
      <g strokeLinejoin="round">
        <path d="M44 15.5L58 22V46.5L44 56Z" fill={`url(#${id}r)`} stroke={`url(#${id}r)`} strokeWidth="2.4" />
        <path d="M7 19.5L44 15.5V56L7 50.5Z" fill={`url(#${id}l)`} stroke={`url(#${id}l)`} strokeWidth="2.4" />
        <path d="M7 19.5L23 9.5L58 14.5V21L44 16.5Z" fill={`url(#${id}t)`} stroke={`url(#${id}t)`} strokeWidth="2.4" />
      </g>
      <g fill="none" stroke="#26215C" strokeWidth="2.6" strokeLinecap="round">
        {eye(17.5, 32)}
        {eye(33, 31.4)}
        <path d={mood === "thinking" ? "M22 42.6q3.4 2 6.6 -0.4" : mood === "waiting" ? "M22.5 43h6" : "M20 41.5q5.4 5.6 11 0"} />
      </g>
      {open ? (
        <g fill="#26215C">
          <circle cx="17.5" cy={31.5 + lift} r="3.3" />
          <circle cx="33" cy={30.9 + lift} r="3.3" />
          <circle cx="18.7" cy={30.3 + lift} r="1.1" fill="#fff" />
          <circle cx="34.2" cy={29.7 + lift} r="1.1" fill="#fff" />
        </g>
      ) : null}
    </svg>
  );
}
