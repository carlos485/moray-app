interface SwitchProps {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

/** An on/off control for settings that apply at once. */
export function Switch({ label, checked, disabled = false, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`relative h-6 w-10 shrink-0 rounded-full disabled:opacity-50 ${
        checked ? 'bg-accent' : 'bg-border-strong'
      }`}
      onClick={() => onChange(!checked)}
    >
      <span
        aria-hidden="true"
        className={`absolute top-1 left-1 size-4 rounded-full bg-on-accent transition-transform duration-(--duration-state) ease-(--ease-out) ${
          checked ? 'translate-x-4' : ''
        }`}
      />
    </button>
  );
}
