import type { Metadata } from "next";
import { ChildSignIn } from "@/components/public/join/ChildSignIn";

export const metadata: Metadata = { title: "Your Child’s Sign-In" };

export default function Page() {
  return <ChildSignIn />;
}
