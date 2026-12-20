import { useState } from 'react';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { useVault, useVaultAction } from './use-vault';

/** Shows the recovery code once; it cannot be read again afterwards. */
export function RecoveryCodeDialog({ code }: { code: string }) {
  const { vault } = useStores();
  const biometricAvailable = useVault((state) => state.status.biometricAvailable);
  const [copied, setCopied] = useState(false);
  const [enableBiometric, setEnableBiometric] = useState(biometricAvailable);
  const { busy, error, run } = useVaultAction();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const confirm = async () => {
    if (enableBiometric) {
      // A refused biometric prompt must not trap the user on this screen: the code is saved.
      await run(() => vault.getState().setBiometric(true));
    }
    vault.getState().dismissRecoveryCode();
  };

  return (
    <Dialog
      title={es.vault.recoveryCode.title}
      onClose={() => undefined}
      footer={
        <Button variant="primary" disabled={busy} onClick={() => void confirm()}>
          {es.vault.recoveryCode.confirm}
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <p>{es.vault.recoveryCode.body}</p>
        <code
          aria-label={es.vault.recoveryCode.title}
          className="select-all rounded border border-border bg-bg px-3 py-2 text-center font-mono text-base tracking-wider"
        >
          {code}
        </code>
        <div className="flex items-center gap-3">
          <Button onClick={() => void copy()}>{es.vault.recoveryCode.copy}</Button>
          {copied && (
            <span role="status" className="text-xs text-fg-muted">
              {es.vault.recoveryCode.copied}
            </span>
          )}
        </div>
        {biometricAvailable && (
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={enableBiometric}
              onChange={(event) => setEnableBiometric(event.target.checked)}
            />
            {es.vault.menu.biometric}
          </label>
        )}
        {error && (
          <p role="alert" className="text-xs text-method-delete">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
