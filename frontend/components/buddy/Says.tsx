"use client";

import type { BuddyMood } from "@/components/brand/Buddy";
import { BuddySays } from "@/components/buddy/BuddySays";
import { useHome } from "@/lib/store";
import { cn } from "@/lib/utils";

/**
 * Words inside a child's page. The Buddy says them when the child has the
 * Buddy. Without it they stand on the page by themselves: a sentence as plain
 * text, and something to work with (`card`) on its own surface.
 */
export function Says({ mood, card = false, children, className }: { mood?: BuddyMood; card?: boolean; children: React.ReactNode; className?: string }) {
  const { withBuddy } = useHome();
  if (!children) return null;
  if (withBuddy) return <BuddySays mood={mood} className={className}>{children}</BuddySays>;
  return <div className={cn("leading-relaxed", card ? "rounded-3xl border border-line bg-surface p-5" : "max-w-prose text-content-muted sm:text-lg", className)}>{children}</div>;
}
