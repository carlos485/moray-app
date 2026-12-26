import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

interface AuthFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** Shown at the end of the label row, e.g. a «forgot it?» link. */
  labelAddon?: ReactNode;
  /** Rendered under the input, e.g. a strength meter or a hint. */
  children?: ReactNode;
}

export function AuthField({ label, labelAddon, children, ...rest }: AuthFieldProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.25">
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-fg-muted">
          {label}
        </label>
        {labelAddon}
      </div>
      <input
        id={id}
        className="h-8.5 rounded-md border border-border-strong bg-field px-2.5 text-fg focus:border-accent focus:outline-none"
        {...rest}
      />
      {children}
    </div>
  );
}
