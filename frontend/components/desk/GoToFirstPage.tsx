"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { firstPage } from "@/lib/desk/staff";
import { useDesk } from "./Desk";

/** Signed in at the front door: on to the page this person starts from. */
export function GoToFirstPage() {
  const { me } = useDesk();
  const router = useRouter();
  const to = firstPage(me);
  useEffect(() => router.replace(to), [router, to]);
  return <p role="status" className="text-content-muted">Opening your first page</p>;
}
