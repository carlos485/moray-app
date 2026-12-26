import { useState } from 'react';
import { es } from '../../i18n/es';
import { Button } from '../../ui/Button';
import type { ProtectedValueController } from './use-protected-value';

interface ProtectedValueInputProps {
  controller: ProtectedValueController;
  label: string;
  /** Hides the text while typing: secret and protected values. */
  masked: boolean;
  /** Marks the field of a value that will be encrypted. */
  emphasized?: boolean;
}

/** The value field of a variable dialog: sealed values show a lock until unlocked. */
export function ProtectedValueInput({
  controller,
  label,
  masked,
  emphasized = false,
}: ProtectedValueInputProps) {
  const { locked, value, setValue, unlock, error } = controller;
  const [shown, setShown] = useState(false);

  return (
    <div className="flex flex-col gap-1.25 text-fg-muted">
      <span aria-hidden="true">{label}</span>
      {locked ? (
        <div className="flex items-center gap-2">
          <output className="flex-1 rounded-md border border-border-strong bg-field px-2.5 py-1.5 font-mono">
            {es.vault.lockedValue}
          </output>
          <Button onClick={() => void unlock()}>{es.vault.unlockValue}</Button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <input
            type={masked && !shown ? 'password' : 'text'}
            value={value}
            aria-label={label}
            autoComplete="off"
            spellCheck={false}
            className={`min-w-0 flex-1 rounded-md border ${emphasized ? 'border-accent' : 'border-border-strong'} bg-field px-2.5 py-1.75 font-mono text-[12.5px] text-fg focus:border-accent focus:outline-none`}
            onChange={(event) => setValue(event.target.value)}
          />
          {masked && (
            <Button onClick={() => setShown(!shown)}>
              {shown ? es.variables.hide : es.variables.reveal}
            </Button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs text-method-delete">
          {error}
        </p>
      )}
    </div>
  );
}
