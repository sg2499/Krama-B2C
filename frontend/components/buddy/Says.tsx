"use client";

import type { BuddyMood } from "@/components/brand/Buddy";
import { BuddySays } from "@/components/buddy/BuddySays";
import { useHome } from "@/lib/store";

/**
 * Words inside a child's page. The Buddy says them when the child has the
 * Buddy. Without it they stand on the page by themselves, as plain text.
 */
export function Says({ mood, children }: { mood?: BuddyMood; children: React.ReactNode }) {
  const { withBuddy } = useHome();
  if (!children) return null;
  if (withBuddy) return <BuddySays mood={mood}>{children}</BuddySays>;
  return <div className="max-w-prose leading-relaxed text-content-muted sm:text-lg">{children}</div>;
}
