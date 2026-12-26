import { useId, type ReactNode } from 'react';

export interface RadioCard<Value extends string> {
  value: Value;
  title: string;
  description: string;
  icon?: ReactNode;
}

interface RadioCardsProps<Value extends string> {
  label: string;
  options: readonly RadioCard<Value>[];
  value: Value;
  onChange: (value: Value) => void;
}

/** One choice among a few that each need a line of explanation. */
export function RadioCards<Value extends string>({
  label,
  options,
  value,
  onChange,
}: RadioCardsProps<Value>) {
  const groupId = useId();
  return (
    <div role="radiogroup" aria-labelledby={groupId} className="flex flex-col gap-1.5">
      <span id={groupId} className="text-fg-muted">
        {label}
      </span>
      <div className="flex gap-2">
        {options.map((option) => {
          const descriptionId = `${groupId}-${option.value}`;
          return (
            <label
              key={option.value}
              className="flex flex-1 cursor-pointer flex-col gap-0.75 rounded-lg border border-border px-2.75 py-2.25 has-checked:border-accent has-checked:bg-selsoft has-focus-visible:outline-2 has-focus-visible:outline-accent"
            >
              <input
                type="radio"
                name={groupId}
                className="sr-only"
                aria-label={option.title}
                aria-describedby={descriptionId}
                checked={option.value === value}
                onChange={() => onChange(option.value)}
              />
              <span className="flex items-center gap-1.25 font-semibold">
                {option.icon}
                {option.title}
              </span>
              <span id={descriptionId} className="text-xs text-fg-muted">
                {option.description}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
