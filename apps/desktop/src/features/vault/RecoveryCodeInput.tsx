import { useRef, type ClipboardEvent } from 'react';
import {
  RECOVERY_GROUP_LENGTH,
  isCompleteRecoveryCode,
  splitRecoveryCode,
} from '../../core/vault/recovery-code';
import { es } from '../../i18n/es';

interface RecoveryCodeInputProps {
  /** One entry per box. */
  groups: string[];
  onChange: (groups: string[]) => void;
}

export function RecoveryCodeInput({ groups, onChange }: RecoveryCodeInputProps) {
  const boxes = useRef<Array<HTMLInputElement | null>>([]);
  const copy = es.vault.recover;

  const type = (index: number, value: string) => {
    const next = [...groups];
    next[index] = value.toUpperCase().slice(0, RECOVERY_GROUP_LENGTH);
    onChange(next);
    if (next[index].length === RECOVERY_GROUP_LENGTH) boxes.current[index + 1]?.focus();
  };

  const paste = (event: ClipboardEvent) => {
    event.preventDefault();
    onChange(splitRecoveryCode(event.clipboardData.getData('text')));
  };

  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-fg-muted">{copy.code}</legend>
      <div className="flex gap-1.5">
        {groups.map((group, index) => (
          <input
            key={index}
            ref={(element) => {
              boxes.current[index] = element;
            }}
            autoFocus={index === 0}
            aria-label={copy.group(index + 1)}
            value={group}
            spellCheck={false}
            autoComplete="off"
            className="w-0 min-w-0 flex-1 rounded-md border border-border-strong bg-field px-1 py-1.5 text-center font-mono tracking-[0.08em] text-fg focus:border-accent focus:outline-none"
            onChange={(event) => type(index, event.target.value)}
            onPaste={paste}
          />
        ))}
      </div>
      {isCompleteRecoveryCode(groups.join('')) && (
        <p className="text-xs text-ok">✓ {copy.validFormat}</p>
      )}
    </fieldset>
  );
}
