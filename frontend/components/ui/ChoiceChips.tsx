import { cn } from "@/lib/utils";

/** A short list to pick from, drawn as chips. One answer uses radio buttons,
 *  several use tick boxes, so a keyboard and a screen reader both know which. */
export function ChoiceChips<T extends string | number>({
  legend,
  name,
  options,
  selected,
  onToggle,
  multiple = false,
  hideLegend = false,
  look = "chips",
}: {
  legend: string;
  name: string;
  /** `say`: what a child or parent who hears the page is told, when the label is
   *  too short to stand alone. It holds the label. */
  options: { value: T; label: string; say?: string }[];
  selected: readonly T[];
  onToggle: (value: T) => void;
  multiple?: boolean;
  hideLegend?: boolean;
  /** `days`: seven boxes in a row. `one-of`: one bar with the choice raised.
   *  `one-of-night`: the same bar on a night page. `pick`: equal boxes across a
   *  white card. */
  look?: "chips" | "days" | "one-of" | "one-of-night" | "pick";
}) {
  if (look === "pick")
    return (
      <fieldset>
        <legend className={cn("mb-2 text-[1.0625rem] font-semibold", hideLegend && "sr-only")}>{legend}</legend>
        <div className="k-pick" style={{ "--k-many": options.length, "--k-many-small": Math.min(options.length, 3) } as React.CSSProperties}>
          {options.map(({ value, label, say }) => (
            <label key={value}>
              <input type={multiple ? "checkbox" : "radio"} name={name} aria-label={say} checked={selected.includes(value)} onChange={() => onToggle(value)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
    );
  return (
    <fieldset>
      <legend className={cn("mb-3 font-semibold", hideLegend && "sr-only")}>{legend}</legend>
      <div className={look === "chips" ? "flex flex-wrap gap-2" : look === "days" ? "grid grid-cols-7 gap-1.5 sm:gap-2" : cn("grid auto-cols-fr grid-flow-col gap-1 rounded-2xl p-1", look === "one-of" ? "bg-(--k-bar,var(--color-surface-brand))" : "border border-white/25")}>
        {options.map((option) => {
          const on = selected.includes(option.value);
          return (
            <label
              key={option.value}
              className={cn(
                "inline-flex cursor-pointer items-center font-semibold transition-colors",
                look === "chips" ? "min-h-11 rounded-full border px-4 text-sm" : look === "days" ? "min-h-13 justify-center rounded-xl border text-sm sm:text-base" : "min-h-11 justify-center rounded-xl px-1.5 text-center text-[0.9375rem] leading-tight",
                "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2",
                look === "one-of-night" ? "has-[:focus-visible]:outline-saffron-200" : "has-[:focus-visible]:outline-brand-500",
                look === "one-of-night"
                  ? on ? "bg-white px-5 text-brand-950" : "px-5 text-white hover:bg-white/10"
                  : look === "one-of"
                  ? on ? "bg-surface text-content-brand shadow-[0_2px_8px_rgba(38,33,92,0.16)]" : "text-content-muted hover:text-content-brand"
                  : on ? "border-brand-700 bg-brand-700 text-white" : "border-line-strong bg-surface text-content hover:border-brand-400",
              )}
            >
              <input type={multiple ? "checkbox" : "radio"} name={name} className="sr-only" checked={on} onChange={() => onToggle(option.value)} />
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
