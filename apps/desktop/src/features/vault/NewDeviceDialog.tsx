import { useState, type FormEvent } from 'react';
import { es } from '../../i18n/es';
import { useAuth, useOptionalAuthStore } from '../../state/auth-context';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { Switch } from '../../ui/Switch';
import { LockIllustration } from '../../ui/watercolor/Details';
import { AuthField } from '../auth/AuthField';
import { RecoverDialog } from './RecoverDialog';
import { useProtectedVariables } from './use-protected-variables';
import { useVault, useVaultAction } from './use-vault';

const FORM_ID = 'vault-new-device';

function AccountLine() {
  const email = useAuth((state) => state.session?.email ?? '');
  return <p className="text-xs text-fg-muted">{es.vault.newDevice.connectedAs(email)}</p>;
}

/** The first time this computer needs the vault (SPEC §5.6). */
export function NewDeviceDialog() {
  const { vault } = useStores();
  const biometricAvailable = useVault((state) => state.status.biometricAvailable);
  const count = useProtectedVariables().length;
  const hasAccounts = useOptionalAuthStore() !== null;
  const [masterKey, setMasterKey] = useState('');
  const [useHello, setUseHello] = useState(biometricAvailable);
  const [recovering, setRecovering] = useState(false);
  const { busy, error, run } = useVaultAction();
  const copy = es.vault.newDevice;
  const cancel = () => vault.getState().cancelPrompt();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (masterKey === '') return;
    const opened = await run(() => vault.getState().unlockWithMasterKey(masterKey));
    // A refused prompt leaves Windows Hello off; Ajustes shows it and offers it again.
    if (opened && useHello) await run(() => vault.getState().setBiometric(true));
  };

  if (recovering) {
    return <RecoverDialog onClose={() => setRecovering(false)} onReset={cancel} />;
  }
  return (
    <Dialog
      title={es.vault.unlock.openTitle}
      widthRem={40}
      onClose={cancel}
      footer={
        <>
          <Button onClick={cancel}>{copy.later}</Button>
          <Button type="submit" form={FORM_ID} variant="primary" disabled={busy || !masterKey}>
            {copy.submit}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={(event) => void submit(event)} className="flex gap-5 py-1">
        <LockIllustration />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div>
            <h3 className="mb-1 text-[17px] font-semibold">{copy.heading}</h3>
            <p className="leading-[19px] text-fg-muted">{copy.body(count)}</p>
          </div>
          {hasAccounts && <AccountLine />}
          <AuthField
            autoFocus
            type="password"
            autoComplete="current-password"
            label={es.vault.unlock.masterKey}
            value={masterKey}
            onChange={(event) => setMasterKey(event.target.value)}
          />
          {biometricAvailable && (
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <div className="font-medium">{es.vault.recoveryCode.useBiometric}</div>
                <div className="text-xs text-fg-muted">{copy.biometricHint}</div>
              </div>
              <Switch
                label={es.vault.recoveryCode.useBiometric}
                checked={useHello}
                onChange={setUseHello}
              />
            </div>
          )}
          <p className="text-xs text-fg-muted">
            {copy.meanwhile}{' '}
            <button
              type="button"
              className="text-accent hover:underline"
              onClick={() => setRecovering(true)}
            >
              {copy.useCode}
            </button>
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
