import { Alone } from "@/components/control/Look";
import { ButtonLink } from "@/components/ui/Button";

export default function ControlNotFound() {
  return <Alone title="No Page Here" ways={<ButtonLink href="/control/today" size="xl" variant="gold">Go to Today</ButtonLink>}>Krama Control has no page at this address. Today lists everything that needs you.</Alone>;
}
