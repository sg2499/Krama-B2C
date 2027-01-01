import { Top } from "./Top";

/** A page with a few words and a way on, for when there is nothing else to show. */
export function Plain({ title, line, children }: { title: string; line: string; children: React.ReactNode }) {
  return (
    <div className="k-night flex min-h-dvh flex-col">
      <Top />
      <main id="main" className="k-row flex-1 content-center py-10">
        <div className="col-span-full">
          <h1 className="k-own-title">{title}</h1>
          <p className="k-night-soft mt-3 text-[1.125rem] leading-relaxed">{line}</p>
          <div className="mt-7 flex flex-wrap gap-3">{children}</div>
        </div>
      </main>
    </div>
  );
}
