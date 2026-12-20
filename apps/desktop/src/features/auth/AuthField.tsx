import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

interface AuthFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** Shown at the end of the label row, e.g. a «forgot it?» link. */
  labelAddon?: ReactNode;
}

export function AuthField({ label, labelAddon, ...rest }: AuthFieldProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-fg-muted">
          {label}
        </label>
        {labelAddon}
      </div>
      <input
        id={id}
        className="h-9 rounded-md border border-border bg-field px-2.5 text-fg focus:border-accent focus:outline-none"
        {...rest}
      />
    </div>
  );
}
