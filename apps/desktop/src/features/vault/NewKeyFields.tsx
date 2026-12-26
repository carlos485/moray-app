import { masterKeyStrength } from '../../core/vault/strength';
import { MIN_MASTER_KEY_LENGTH } from '../../core/vault/types';
import { es } from '../../i18n/es';
import { AuthField } from '../auth/AuthField';
import { StrengthMeter } from './StrengthMeter';
import type { NewKey } from './use-new-key';

function Check({ passed, children }: { passed: boolean; children: string }) {
  return (
    <li className={`flex gap-1.5 ${passed ? 'text-ok' : 'text-fg-muted'}`}>
      <span aria-hidden="true">{passed ? '✓' : '○'}</span>
      {children}
    </li>
  );
}

interface NewKeyFieldsProps {
  newKey: NewKey;
  label: string;
  confirmLabel: string;
  autoFocus?: boolean;
  /** The current key, when it was typed: the new one has to differ. */
  previous?: string;
}

export function NewKeyFields({
  newKey,
  label,
  confirmLabel,
  autoFocus = false,
  previous,
}: NewKeyFieldsProps) {
  return (
    <>
      <AuthField
        autoFocus={autoFocus}
        type="password"
        autoComplete="new-password"
        label={label}
        value={newKey.key}
        onChange={(event) => newKey.setKey(event.target.value)}
      />
      <StrengthMeter level={masterKeyStrength(newKey.key)} />
      <AuthField
        type="password"
        autoComplete="new-password"
        label={confirmLabel}
        value={newKey.confirmation}
        onChange={(event) => newKey.setConfirmation(event.target.value)}
      />
      <ul className="flex flex-col gap-0.5 text-[12.5px]">
        <Check passed={newKey.longEnough}>{es.vault.setup.minLength(MIN_MASTER_KEY_LENGTH)}</Check>
        <Check passed={newKey.matches}>{es.vault.setup.matches}</Check>
        {previous !== undefined && (
          <Check passed={newKey.key !== '' && newKey.key !== previous}>
            {es.vault.changeKey.differs}
          </Check>
        )}
      </ul>
    </>
  );
}
