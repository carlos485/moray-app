import { useState, type FormEvent } from 'react';
import { masterKeyStrength } from '../../core/vault/strength';
import { MIN_MASTER_KEY_LENGTH } from '../../core/vault/types';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { LockIllustration } from '../../ui/watercolor/Details';
import { AuthField } from '../auth/AuthField';
import { StrengthMeter } from './StrengthMeter';
import { useVaultAction } from './use-vault';

function Check({ passed, children }: { passed: boolean; children: string }) {
  return (
    <li className={`flex gap-1.5 ${passed ? 'text-ok' : 'text-fg-muted'}`}>
      <span aria-hidden="true">{passed ? '✓' : '○'}</span>
      {children}
    </li>
  );
}

/** Step 1 of the wizard: choose the master key (SPEC §5.6). */
export function SetupDialog() {
  const { vault } = useStores();
  const [masterKey, setMasterKey] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const { busy, error, run } = useVaultAction();

  const longEnough = masterKey.length >= MIN_MASTER_KEY_LENGTH;
  const matches = masterKey !== '' && confirmation === masterKey;
  const canSubmit = longEnough && matches && !busy;
  const cancel = () => vault.getState().cancelPrompt();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (canSubmit) void run(() => vault.getState().createVault(masterKey));
  };

  return (
    <Dialog
      title={es.vault.wizard.title}
      aside={es.vault.wizard.step(1)}
      widthRem={40}
      onClose={cancel}
      footer={
        <>
          <Button onClick={cancel}>{es.common.cancel}</Button>
          <Button type="submit" form="vault-setup" variant="primary" disabled={!canSubmit}>
            {es.vault.wizard.continue}
          </Button>
        </>
      }
    >
      <form id="vault-setup" onSubmit={submit} className="flex gap-5 py-1">
        <LockIllustration />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div>
            <h3 className="mb-1 text-[17px] font-semibold">{es.vault.setup.title}</h3>
            <p className="leading-[19px] text-fg-muted">{es.vault.setup.intro}</p>
          </div>
          <AuthField
            autoFocus
            type="password"
            autoComplete="new-password"
            label={es.vault.setup.masterKey}
            value={masterKey}
            onChange={(event) => setMasterKey(event.target.value)}
          />
          <StrengthMeter level={masterKeyStrength(masterKey)} />
          <AuthField
            type="password"
            autoComplete="new-password"
            label={es.vault.setup.confirm}
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
          />
          <ul className="flex flex-col gap-0.5 text-[12.5px]">
            <Check passed={longEnough}>{es.vault.setup.minLength(MIN_MASTER_KEY_LENGTH)}</Check>
            <Check passed={matches}>{es.vault.setup.matches}</Check>
          </ul>
          <p className="rounded-md border border-warn/40 bg-warn/10 px-2.5 py-2 leading-[18px] text-warn">
            {es.vault.setup.warning}
          </p>
          {error && (
            <p role="alert" className="text-xs text-method-delete">
              {error}
            </p>
          )}
        </div>
      </form>
    </Dialog>
  );
}
