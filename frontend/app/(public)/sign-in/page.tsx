import type { Metadata } from "next";
import { SignIn } from "@/components/public/join/SignIn";

export const metadata: Metadata = { title: "Sign In" };

export default function Page() {
  return <SignIn />;
}
