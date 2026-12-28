import Image from "next/image";
import largeProud from "@/assets/look/buddy-large-proud.webp";
import largeReady from "@/assets/look/buddy-large-ready.webp";
import largeThinking from "@/assets/look/buddy-large-thinking.webp";
import proud from "@/assets/look/buddy-proud.webp";
import ready from "@/assets/look/buddy-ready.webp";
import thinking from "@/assets/look/buddy-thinking.webp";
import waiting from "@/assets/look/buddy-waiting.webp";
import { cn } from "@/lib/utils";

/**
 * Krama Buddy: the gold step of the Krama staircase, with a face.
 *   ready    eyes open       thinking  eyes up
 *   proud    eyes smiling    waiting   eyes closed, while a check is on
 */
export type BuddyMood = "ready" | "thinking" | "proud" | "waiting";

const FACE = { ready, thinking, proud, waiting } as const;

/** Beside words that say the same, so it is never described. */
export function BuddyFace({ mood = "ready", className }: { mood?: BuddyMood; className?: string }) {
  return <Image src={FACE[mood]} alt="" unoptimized className={cn("h-12 w-12 shrink-0", className)} />;
}

const LARGE = { ready: largeReady, thinking: largeThinking, proud: largeProud } as const;
export type LargeMood = keyof typeof LARGE;

/** The Buddy beside a page, as large as the room it has. Its faces lie on top of
 *  each other, so it changes its look without a blink. */
export function BuddyLarge({ mood, className }: { mood: LargeMood; className?: string }) {
  return (
    <div aria-hidden className={cn("k-buddy", className)}>
      {(Object.keys(LARGE) as LargeMood[]).map((m) => (
        <Image key={m} src={LARGE[m]} alt="" unoptimized className={m === mood ? undefined : "opacity-0"} />
      ))}
    </div>
  );
}
