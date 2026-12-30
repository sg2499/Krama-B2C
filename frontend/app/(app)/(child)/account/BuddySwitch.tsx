"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { CHILD } from "@/lib/sample/family";
import { useHome } from "@/lib/store";
import { BUDDY_FACTS } from "@/lib/weKeep";

/** What a parent sees behind the Parent Code. Each way, what will happen is
 *  said first. Turning it on asks as joining does, with the same facts. This
 *  one works in the outline. */
export function BuddySwitch({ onClose }: { onClose: () => void }) {
  const { buddy, buddyNow, metBuddy, setBuddy, lock } = useHome();
  const kramaOff = buddyNow === "krama-off";
  const [changed, setChanged] = useState(false);
  const top = useRef<HTMLParagraphElement>(null);
  useEffect(() => top.current?.focus({ preventScroll: true }), [changed]);
  const child = CHILD.firstName;

  if (changed && kramaOff)
    return (
      <>
        <p ref={top} tabIndex={-1} className="text-lg font-semibold leading-relaxed outline-hidden">Your answer is {buddy === "on" ? "Yes" : "No"} now.</p>
        <p className="mt-2 leading-relaxed">
          The Buddy stays off until Krama turns it on again.{" "}
          {buddy === "off"
            ? `${child} won’t have it then either.`
            : metBuddy
              ? `Then ${child} finds it where it was.`
              : `Then it says hello to ${child} first: that it is an AI, and that you can read every message.`}
        </p>
        <Button size="xl" fullWidth className="mt-6" onClick={onClose}>Close</Button>
      </>
    );
  if (changed)
    return (
      <>
        <p ref={top} tabIndex={-1} className="text-lg font-semibold leading-relaxed outline-hidden">The Buddy is {buddy}.</p>
        <p className="mt-2 leading-relaxed">
          {buddy === "off"
            ? `${child}’s pages no longer show it. You can turn it on again here.`
            : metBuddy
              ? `${child} will find it where it was. You can turn it off again here.`
              : `It says hello to ${child} ${lock ? "after the check that is open now" : `on the next page ${child} opens`}: that it is an AI, and that you can read every message.`}
        </p>
        <Button size="xl" fullWidth className="mt-6" onClick={onClose}>Close</Button>
      </>
    );

  const turn = (choice: typeof buddy) => () => {
    setBuddy(choice);
    setChanged(true);
  };
  return buddy === "on" ? (
    <>
      <p ref={top} tabIndex={-1} className="text-lg leading-relaxed outline-hidden">{kramaOff ? `Krama has turned the Buddy off for now, for every child. Your own answer is Yes, and it is kept. If you change it to No:` : "The Buddy is on now. If you turn it off:"}</p>
      <ul className="k-points">
        <li>{kramaOff ? `It stays off for ${child} when Krama turns it on again.` : "It stops at once, on every page."}</li>
        <li>Lessons, practice, hints and checks stay as they are.</li>
        <li>The messages so far are kept for you to read, and deleted with the account.</li>
      </ul>
      <div className="k-two mt-5">
        <button type="button" onClick={turn("off")}>{kramaOff ? "Change It to No" : "Turn the Buddy Off"}</button>
        <button type="button" onClick={onClose}>{kramaOff ? "Keep It as Yes" : "Leave It On"}</button>
      </div>
    </>
  ) : (
    <>
      <p ref={top} tabIndex={-1} className="text-lg leading-relaxed outline-hidden">{kramaOff ? "Krama has turned the Buddy off for now. Your own answer is No. Before you change it for later:" : "The Buddy is off now. Before you turn it on:"}</p>
      <ul className="k-points">
        {BUDDY_FACTS.map((fact) => <li key={fact}>{fact}</li>)}
      </ul>
      <p id="may" className="mt-4 text-lg font-bold leading-snug">May {child} use the Buddy{kramaOff ? " when it is on again" : ""}?</p>
      {/* Alike and side by side: neither answer is pressed on the parent. */}
      <div role="group" aria-labelledby="may" className="k-two mt-3">
        <button type="button" onClick={turn("on")}>Yes</button>
        <button type="button" onClick={onClose}>No</button>
      </div>
    </>
  );
}
