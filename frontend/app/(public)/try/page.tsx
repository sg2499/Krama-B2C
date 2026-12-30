import type { Metadata } from "next";
import { TryRunner } from "@/components/public/TryRunner";
import { TRY_SKILL } from "@/lib/public";

export const metadata: Metadata = { title: "Try One Skill" };

export default function Try() {
  return <TryRunner skill={TRY_SKILL} />;
}
