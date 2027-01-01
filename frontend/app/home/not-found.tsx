import { Plain } from "@/components/home/Plain";
import { ButtonLink } from "@/components/ui/Button";

export default function HomeNotFound() {
  return (
    <Plain title="This Page Isn’t in Krama Home" line="The link may be old or mistyped. Your own page is one tap away.">
      <ButtonLink href="/today" variant="gold" size="xl">Go to Today</ButtonLink>
    </Plain>
  );
}
