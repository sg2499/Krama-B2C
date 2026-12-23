import type { Metadata } from "next";
import { findChapter } from "@/lib/sample/course";

export async function generateMetadata({ params }: { params: Promise<{ chapterId: string }> }): Promise<Metadata> {
  const { chapterId } = await params;
  return { title: findChapter(chapterId)?.title ?? "Chapter Not Found" };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
