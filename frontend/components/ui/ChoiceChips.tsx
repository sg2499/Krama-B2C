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
}: {
  legend: string;
  name: string;
  options: { value: T; label: string }[];
  selected: readonly T[];
  onToggle: (value: T) => void;
  multiple?: boolean;
  hideLegend?: boolean;
}) {
  return (
    <fieldset>
      <legend className={cn("mb-3 font-semibold", hideLegend && "sr-only")}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const on = selected.includes(option.value);
          return (
            <label
              key={option.value}
              className={cn(
                "inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-semibold transition-colors",
                "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-500",
                on ? "border-brand-700 bg-brand-700 text-white" : "border-line-strong bg-surface text-content hover:border-brand-400",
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
