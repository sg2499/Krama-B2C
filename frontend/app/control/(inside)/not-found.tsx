import { ButtonLink } from "@/components/ui/Button";

export default function ControlNotFound() {
  return (
    <div>
      <h1 className="font-display text-display-md font-semibold">No Page Here</h1>
      <p className="mt-2 max-w-prose leading-relaxed text-content-muted">Krama Control has no page at this address. Today lists everything that needs you.</p>
      <ButtonLink href="/control/today" className="mt-6">Go to Today</ButtonLink>
    </div>
  );
}
