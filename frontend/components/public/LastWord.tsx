import { StartLine, WayIn } from "./StartButtons";

/** How a public page ends: the way in, in the night above the footer. The front
 *  page ends with the same words. */
export function LastWord() {
  return (
    <section aria-labelledby="start" className="on-ink k-night k-pad">
      <div className="k-edge">
        <h2 id="start" className="k-h2">Start with one skill.</h2>
        <div className="k-last">
          <StartLine className="k-lead k-night-soft" />
          <WayIn other={{ href: "/try", label: "Try One Skill" }} className="k-last-ways" />
        </div>
      </div>
    </section>
  );
}
