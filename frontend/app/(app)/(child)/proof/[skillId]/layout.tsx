import type { Metadata } from "next";
import { TITLES } from "@/lib/sample/course";

export async function generateMetadata({ params }: { params: Promise<{ skillId: string }> }): Promise<Metadata> {
  const { skillId } = await params;
  return { title: `Proof Page: ${TITLES[skillId] ?? "Not Found"}` };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
