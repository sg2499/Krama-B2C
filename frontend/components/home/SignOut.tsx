"use client";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Refused } from "@/components/ui/Refused";
import { useSending } from "@/components/ui/useSending";
import { useChild } from "./Home";

/** Asked first: a child who signs out needs the password to come back (W8). */
export function SignOut({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { me, signOut, covered } = useChild();
  const { busy, refusal, send } = useSending();
  return (
    <Modal open={open && !covered} onClose={onClose} title={`Sign ${me.firstName} Out?`} look="home">
      <p className="text-lg leading-relaxed">{me.firstName}’s work is kept. To come back, you need {me.firstName}’s sign-in name and password.</p>
      <Refused refusal={refusal} className="mt-4" />
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <Button size="xl" loading={busy} onClick={() => void send(signOut)}>Sign Out</Button>
        <Button size="xl" variant="secondary" onClick={onClose}>Stay Signed In</Button>
      </div>
    </Modal>
  );
}
