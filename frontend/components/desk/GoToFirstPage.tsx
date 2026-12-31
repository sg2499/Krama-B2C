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
  return <div className="on-ink kc-page"><p role="status" className="kc-lead">Opening your first page</p></div>;
}
