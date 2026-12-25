import { ButtonLink } from "@/components/ui/Button";
import { Outside } from "@/components/desk/Parts";

export default function DeskNotFound() {
  return (
    <Outside title="No Page Here" line="Krama Control has no page at this address. It may have been mistyped.">
      <ButtonLink href="/desk" size="lg">Open Krama Control</ButtonLink>
    </Outside>
  );
}
