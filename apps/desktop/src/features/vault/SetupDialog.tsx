import { useState, type FormEvent } from 'react';
import { MIN_MASTER_KEY_LENGTH } from '../../core/vault/types';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { AuthField } from '../auth/AuthField';
import { useVaultAction } from './use-vault';

/** First use of a protected variable: choose the master key (SPEC §5.6). */
export function SetupDialog() {
  const { vault } = useStores();
  const [masterKey, setMasterKey] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const { busy, error, run } = useVaultAction();

  const tooShort = masterKey.length < MIN_MASTER_KEY_LENGTH;
  const mismatch = confirmation !== '' && confirmation !== masterKey;
  const canSubmit = !tooShort && confirmation === masterKey && !busy;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    void run(() => vault.getState().createVault(masterKey));
  };

  return (
    <Dialog
      title={es.vault.setup.title}
      onClose={() => vault.getState().cancelPrompt()}
      footer={
        <>
          <Button onClick={() => vault.getState().cancelPrompt()}>{es.common.cancel}</Button>
          <Button type="submit" form="vault-setup" variant="primary" disabled={!canSubmit}>
            {es.vault.setup.create}
          </Button>
        </>
      }
    >
      <form id="vault-setup" onSubmit={submit} className="flex flex-col gap-3">
        <p className="text-fg-muted">{es.vault.setup.intro}</p>
        <AuthField
          autoFocus
          type="password"
          autoComplete="new-password"
          label={es.vault.setup.masterKey}
          value={masterKey}
          onChange={(event) => setMasterKey(event.target.value)}
        />
        {masterKey !== '' && tooShort && (
          <p role="alert" className="text-xs text-method-delete">
            {es.vault.setup.minLength(MIN_MASTER_KEY_LENGTH)}
          </p>
        )}
        <AuthField
          type="password"
          autoComplete="new-password"
          label={es.vault.setup.confirm}
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
        />
        {mismatch && (
          <p role="alert" className="text-xs text-method-delete">
            {es.vault.setup.mismatch}
          </p>
        )}
        {error && (
          <p role="alert" className="text-xs text-method-delete">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}
