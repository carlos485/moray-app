import { useState, type FormEvent } from 'react';
import { MIN_MASTER_KEY_LENGTH } from '../../core/vault/types';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { AuthField } from '../auth/AuthField';
import { useVault, useVaultAction } from './use-vault';

function RecoverForm({ onBack }: { onBack: () => void }) {
  const { vault } = useStores();
  const [code, setCode] = useState('');
  const [newKey, setNewKey] = useState('');
  const { busy, error, run } = useVaultAction();
  const canSubmit = code.trim() !== '' && newKey.length >= MIN_MASTER_KEY_LENGTH && !busy;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (canSubmit) void run(() => vault.getState().unlockWithRecoveryCode(code, newKey));
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <AuthField
        autoFocus
        autoComplete="off"
        label={es.vault.recover.code}
        value={code}
        onChange={(event) => setCode(event.target.value)}
      />
      <AuthField
        type="password"
        autoComplete="new-password"
        label={es.vault.recover.newKey}
        value={newKey}
        onChange={(event) => setNewKey(event.target.value)}
      />
      {newKey !== '' && newKey.length < MIN_MASTER_KEY_LENGTH && (
        <p role="alert" className="text-xs text-method-delete">
          {es.vault.setup.minLength(MIN_MASTER_KEY_LENGTH)}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-method-delete">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button onClick={onBack}>{es.vault.recover.back}</Button>
        <Button type="submit" variant="primary" disabled={!canSubmit}>
          {es.vault.recover.submit}
        </Button>
      </div>
    </form>
  );
}

/**
 * Asks for the master key, on a new computer (to open the vault there) or when the unlock
 * session ended. Offers the computer's biometric check when it is enabled.
 */
export function UnlockDialog() {
  const { vault } = useStores();
  const status = useVault((state) => state.status);
  const [recovering, setRecovering] = useState(false);
  const [masterKey, setMasterKey] = useState('');
  const { busy, error, run } = useVaultAction();
  const cancel = () => vault.getState().cancelPrompt();
  const canUseBiometric = status.deviceOpen && status.biometricEnabled;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (masterKey !== '') void run(() => vault.getState().unlockWithMasterKey(masterKey));
  };

  return (
    <Dialog
      title={
        recovering
          ? es.vault.recover.title
          : status.deviceOpen
            ? es.vault.unlock.unlockTitle
            : es.vault.unlock.openTitle
      }
      onClose={cancel}
    >
      {recovering ? (
        <RecoverForm onBack={() => setRecovering(false)} />
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3">
          {!status.deviceOpen && <p className="text-fg-muted">{es.vault.unlock.openBody}</p>}
          {canUseBiometric && (
            <Button
              variant="primary"
              disabled={busy}
              onClick={() => void run(() => vault.getState().unlockWithBiometric())}
            >
              {es.vault.unlock.biometric}
            </Button>
          )}
          <AuthField
            autoFocus={!canUseBiometric}
            type="password"
            autoComplete="current-password"
            label={es.vault.unlock.masterKey}
            value={masterKey}
            onChange={(event) => setMasterKey(event.target.value)}
          />
          {error && (
            <p role="alert" className="text-xs text-method-delete">
              {error}
            </p>
          )}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              className="text-xs text-accent hover:underline"
              onClick={() => setRecovering(true)}
            >
              {es.vault.unlock.forgot}
            </button>
            <div className="flex gap-2">
              <Button onClick={cancel}>{es.common.cancel}</Button>
              <Button
                type="submit"
                variant={canUseBiometric ? 'secondary' : 'primary'}
                disabled={busy || masterKey === ''}
              >
                {es.vault.unlock.submit}
              </Button>
            </div>
          </div>
        </form>
      )}
    </Dialog>
  );
}
