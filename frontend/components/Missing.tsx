import { ButtonLink } from "@/components/ui/Button";

/** A page that has nothing to show, with the way on. */
export function Missing({ title, children, href, action }: { title: string; children: React.ReactNode; href: string; action: string }) {
  return (
    <div className="mx-auto max-w-xl py-6 sm:py-12">
      <h1 className="font-display text-display-md font-semibold">{title}</h1>
      <p className="mt-4 text-lg leading-relaxed text-content-muted">{children}</p>
      <ButtonLink href={href} className="mt-6">
        {action}
      </ButtonLink>
    </div>
  );
}
