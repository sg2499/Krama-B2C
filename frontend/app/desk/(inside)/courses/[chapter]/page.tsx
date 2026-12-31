import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Chapter } from "@/components/desk/Chapter";
import { idIn } from "@/lib/desk/chapter";

export const metadata: Metadata = { title: "One Chapter" };

export default async function Page({ params }: { params: Promise<{ chapter: string }> }) {
  const id = idIn((await params).chapter);
  return id ? <Chapter id={id} /> : notFound();
}
