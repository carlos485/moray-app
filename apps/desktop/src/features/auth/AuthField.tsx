import { useId, type InputHTMLAttributes } from 'react';

interface AuthFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export function AuthField({ label, ...rest }: AuthFieldProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-fg-muted">
        {label}
      </label>
      <input id={id} className="rounded border border-border bg-bg px-2 py-1.5 text-fg" {...rest} />
    </div>
  );
}
