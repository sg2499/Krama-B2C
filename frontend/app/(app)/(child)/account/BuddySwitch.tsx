"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { CHILD } from "@/lib/sample/family";
import { useHome } from "@/lib/store";
import { BUDDY_FACTS } from "@/lib/weKeep";

const POINTS = "mt-3 grid list-disc gap-2 pl-5 leading-relaxed marker:text-saffron-600";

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
        <p ref={top} tabIndex={-1} className="font-semibold leading-relaxed outline-hidden">Your answer is {buddy === "on" ? "Yes" : "No"} now.</p>
        <p className="mt-2 leading-relaxed">
          The Buddy stays off until Krama turns it on again.{" "}
          {buddy === "off"
            ? `${child} won’t have it then either.`
            : metBuddy
              ? `Then ${child} finds it where it was.`
              : `Then it says hello to ${child} first: that it is an AI, and that you can read every message.`}
        </p>
        <Button className="mt-5" onClick={onClose}>Close</Button>
      </>
    );
  if (changed)
    return (
      <>
        <p ref={top} tabIndex={-1} className="font-semibold leading-relaxed outline-hidden">The Buddy is {buddy}.</p>
        <p className="mt-2 leading-relaxed">
          {buddy === "off"
            ? `${child}’s pages no longer show it. You can turn it on again here.`
            : metBuddy
              ? `${child} will find it where it was. You can turn it off again here.`
              : `It says hello to ${child} ${lock ? "after the check that is open now" : `on the next page ${child} opens`}: that it is an AI, and that you can read every message.`}
        </p>
        <Button className="mt-5" onClick={onClose}>Close</Button>
      </>
    );

  const turn = (choice: typeof buddy) => () => {
    setBuddy(choice);
    setChanged(true);
  };
  return buddy === "on" ? (
    <>
      <p ref={top} tabIndex={-1} className="leading-relaxed outline-hidden">{kramaOff ? `Krama has turned the Buddy off for now, for every child. Your own answer is Yes, and it is kept. If you change it to No:` : "The Buddy is on now. If you turn it off:"}</p>
      <ul className={POINTS}>
        <li>{kramaOff ? `It stays off for ${child} when Krama turns it on again.` : "It stops at once, on every page."}</li>
        <li>Lessons, practice, hints and checks stay as they are.</li>
        <li>The messages so far are kept for you to read, and deleted with the account.</li>
      </ul>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button onClick={turn("off")}>{kramaOff ? "Change It to No" : "Turn the Buddy Off"}</Button>
        <Button variant="secondary" onClick={onClose}>{kramaOff ? "Keep It as Yes" : "Leave It On"}</Button>
      </div>
    </>
  ) : (
    <>
      <p ref={top} tabIndex={-1} className="leading-relaxed outline-hidden">{kramaOff ? "Krama has turned the Buddy off for now. Your own answer is No. Before you change it for later:" : "The Buddy is off now. Before you turn it on:"}</p>
      <ul className={POINTS}>
        {BUDDY_FACTS.map((fact) => <li key={fact}>{fact}</li>)}
      </ul>
      <p id="may" className="mt-4 font-semibold">May {child} use the Buddy{kramaOff ? " when it is on again" : ""}?</p>
      {/* Alike and side by side: neither answer is pressed on the parent. */}
      <div role="group" aria-labelledby="may" className="mt-3 grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={turn("on")}>Yes</Button>
        <Button variant="secondary" onClick={onClose}>No</Button>
      </div>
    </>
  );
}
