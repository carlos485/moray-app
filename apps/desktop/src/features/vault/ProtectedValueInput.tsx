import { es } from '../../i18n/es';
import { Button } from '../../ui/Button';
import type { ProtectedValueController } from './use-protected-value';

interface ProtectedValueInputProps {
  controller: ProtectedValueController;
  label: string;
  /** Hides the text while typing: secret and protected values. */
  masked: boolean;
}

/** The value field of a variable dialog: sealed values show a lock until unlocked. */
export function ProtectedValueInput({ controller, label, masked }: ProtectedValueInputProps) {
  const { locked, value, setValue, unlock, error } = controller;

  return (
    <div className="flex flex-col gap-1">
      <label className="flex flex-col gap-1">
        {label}
        {locked ? (
          <div className="flex items-center gap-2">
            <output className="flex-1 rounded border border-border-strong bg-field px-2 py-1 font-mono text-fg-muted">
              {es.vault.lockedValue}
            </output>
            <Button onClick={() => void unlock()}>{es.vault.unlockValue}</Button>
          </div>
        ) : (
          <input
            type={masked ? 'password' : 'text'}
            value={value}
            autoComplete="off"
            className="rounded border border-border-strong bg-field px-2 py-1 font-mono"
            onChange={(event) => setValue(event.target.value)}
          />
        )}
      </label>
      {error && (
        <p role="alert" className="text-xs text-method-delete">
          {error}
        </p>
      )}
    </div>
  );
}
