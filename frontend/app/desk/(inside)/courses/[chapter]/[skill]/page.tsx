import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Skill } from "@/components/desk/Skill";
import { idIn } from "@/lib/desk/chapter";

export const metadata: Metadata = { title: "One Skill" };

export default async function Page({ params }: { params: Promise<{ chapter: string; skill: string }> }) {
  const { chapter, skill } = await params;
  const [of, id] = [idIn(chapter), idIn(skill)];
  return of && id ? <Skill chapter={of} id={id} /> : notFound();
}
