import { BuddyFace } from "@/components/brand/Buddy";
import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center px-6">
      <BuddyFace mood="thinking" className="h-20 w-20" />
      <h1 className="mt-5 font-display text-display-md font-semibold">This Page Isn’t in Krama Home</h1>
      <p className="mt-2 leading-relaxed text-content-muted">The link may be old or mistyped. Today’s work is one tap away.</p>
      <ButtonLink href="/today" size="lg" className="mt-6">Go to Today</ButtonLink>
    </main>
  );
}
