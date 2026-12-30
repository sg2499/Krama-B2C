"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { CodeInput } from "@/components/ui/CodeInput";
import { CODE_TRIES, freshCode, tryCode } from "@/lib/join";
import { SAMPLE_CODE } from "@/lib/sample/joining";
import { OutlineNote } from "./Step";

/** The six boxes for a code sent to the parent, and a way to get another. */
export function CodeBoxes({ onRight }: { onRight: () => void }) {
  const [typed, setTyped] = useState("");
  const [code, setCode] = useState(freshCode);
  const [sentAgain, setSentAgain] = useState(false);
  const left = CODE_TRIES - code.wrong;
  const closed = code.state === "closed";
  return (
    <div className="mt-6">
      <CodeInput
        large
        label="Six-Digit Code"
        value={typed}
        disabled={closed}
        invalid={code.state === "wrong" && typed === ""}
        aria-describedby="code-problem"
        onChange={(value) => {
          setTyped(value);
          if (value && code.state === "wrong") setCode({ ...code, state: "asking" });
        }}
        onComplete={(value) => {
          const next = tryCode(code, value);
          setCode(next);
          setSentAgain(false);
          if (next.state === "right") return onRight();
          setTyped("");
        }}
      />
      <p id="code-problem" role="alert" className="mt-3 font-semibold leading-relaxed text-coral-700 empty:absolute">
        {closed
          ? "That was five wrong codes, so this one has stopped working. Send a new code to go on."
          : code.state === "wrong"
            ? `That code doesn’t match the one we sent. Check the email and try again.${left <= 2 ? ` You have ${left} ${left === 1 ? "try" : "tries"} left.` : ""}`
            : ""}
      </p>
      <p role="status" className="mt-3 font-semibold leading-relaxed text-jade-700 empty:absolute">{sentAgain ? "A new code is on its way. The one before it has stopped working." : ""}</p>
      <OutlineNote className="mt-3">
        no email is sent. The code is always <strong className="font-semibold tabular-nums">{SAMPLE_CODE}</strong>.
      </OutlineNote>
      <Button
        variant={closed ? "primary" : "tinted"}
        size="xl"
        className="mt-5"
        onClick={() => {
          setCode(freshCode());
          setTyped("");
          setSentAgain(true);
        }}
      >
        Send a New Code
      </Button>
    </div>
  );
}
