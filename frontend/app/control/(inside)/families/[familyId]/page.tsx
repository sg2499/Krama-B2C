import type { Metadata } from "next";
import { OneFamily } from "@/components/control/Families";

// No name in the title: a browser keeps titles in its own history.
export const metadata: Metadata = { title: "One Family" };

export default async function Page({ params }: { params: Promise<{ familyId: string }> }) {
  const { familyId } = await params;
  return <OneFamily key={familyId} id={familyId} />;
}
