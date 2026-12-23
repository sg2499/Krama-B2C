import type { Metadata } from "next";
import { TryRunner } from "@/components/public/TryRunner";
import { TRY_SKILL } from "@/lib/public";

export const metadata: Metadata = { title: "Try One Skill" };

export default function Try() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-14">
      <TryRunner skill={TRY_SKILL} />
    </div>
  );
}
