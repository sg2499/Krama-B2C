"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useHome } from "@/lib/store";

/** Until the public home page arrives (H1 part b), the front door leads to the
 *  child's screens. */
export default function FrontDoor() {
  const { met } = useHome();
  const router = useRouter();
  useEffect(() => router.replace(met ? "/today" : "/welcome"), [met, router]);
  return null;
}
