import type { Metadata } from "next";
import { YourSignIn } from "@/components/desk/YourSignIn";

export const metadata: Metadata = { title: "Your Sign-In" };

export default function Page() {
  return <YourSignIn />;
}
