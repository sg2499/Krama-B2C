"use client";

import { useEffect, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Reads a passage aloud in the device's own voice. No sound is downloaded and
 *  no words are sent anywhere. Hidden on a device that has no voice. */
export function ReadAloud({ text, language = "english", label = "Read Aloud", onNight = false }: { text: string; language?: Language; label?: string; /** `words`: quiet, under a reply. */ onNight?: boolean | "words" }) {
  const [ready, setReady] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const check = () => setReady(window.speechSynthesis.getVoices().length > 0);
    check();
    window.speechSynthesis.addEventListener?.("voiceschanged", check);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", check);
      window.speechSynthesis.cancel();
    };
  }, []);
  useEffect(() => {
    // A new passage: stop the old one.
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [text]);

  if (!ready) return null;

  const toggle = () => {
    window.speechSynthesis.cancel();
    if (speaking) return setSpeaking(false);
    const words = new SpeechSynthesisUtterance(text.replace(/(\d+)\/(\d+)/g, "$1 over $2").replace(/cm²/g, "square centimetres"));
    words.lang = language === "hinglish" ? "hi-IN" : "en-IN";
    words.rate = 0.92;
    words.onend = words.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(words);
  };
  const Icon = speaking ? Square : Volume2;
  return (
    <button
      type="button"
      onClick={toggle}
      className={cn(
        "inline-flex items-center gap-2 font-semibold",
        onNight === "words" ? "min-h-11 text-[0.9375rem] text-white/85 hover:text-white" : onNight ? "h-12 shrink-0 rounded-[0.875rem] border border-white/30 bg-white/10 px-5 text-white hover:bg-white/20" : "min-h-11 rounded-full px-3 text-sm text-content-brand hover:bg-surface-brand",
      )}
    >
      <Icon className="h-4 w-4" aria-hidden />
      {speaking ? "Stop Reading" : label}
    </button>
  );
}
