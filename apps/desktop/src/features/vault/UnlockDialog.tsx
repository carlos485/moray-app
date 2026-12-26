import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { LockIllustration } from '../../ui/watercolor/Details';
import { RecoverDialog } from './RecoverDialog';
import { useVault, useVaultAction } from './use-vault';

const LINK_CLASS = 'text-accent hover:underline';

function UnlockForm({ onForgot, onSettings }: { onForgot: () => void; onSettings?: () => void }) {
  const { vault } = useStores();
  const status = useVault((state) => state.status);
  const subject = useVault((state) => state.prompt?.subject);
  const sessionMinutes = useVault((state) => state.sessionMinutes);
  const [masterKey, setMasterKey] = useState('');
  const { busy, error, run } = useVaultAction();
  const [waitingBiometric, setWaitingBiometric] = useState(false);
  const canUseBiometric = status.biometricEnabled;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (masterKey !== '') void run(() => vault.getState().unlockWithMasterKey(masterKey));
  };

  const unlockWithBiometric = useCallback(async () => {
    setWaitingBiometric(true);
    await run(() => vault.getState().unlockWithBiometric());
    setWaitingBiometric(false);
  }, [run, vault]);

  // The system prompt opens with the dialog; the ref keeps StrictMode from asking twice.
  const prompted = useRef(false);
  useEffect(() => {
    if (!canUseBiometric || prompted.current) return;
    prompted.current = true;
    void unlockWithBiometric();
  }, [canUseBiometric, unlockWithBiometric]);

  const openSettings = () => {
    vault.getState().cancelPrompt();
    onSettings?.();
  };

  return (
    <div className="flex flex-col items-center gap-3.5 px-2 py-2 text-center">
      <LockIllustration size={64} />
      <div>
        <div aria-hidden="true" className="mb-1 text-[17px] font-semibold">
          {es.vault.unlock.unlockTitle}
        </div>
        {subject?.name ? (
          <p className="text-fg-muted">
            {es.vault.unlock.forView} <span className="font-mono text-fg">{subject.name}</span> ·{' '}
            {subject.location}
          </p>
        ) : null}
      </div>
      {canUseBiometric && !waitingBiometric && (
        <Button
          variant="primary"
          className="px-4.5 py-2 font-semibold"
          disabled={busy}
          onClick={() => void unlockWithBiometric()}
        >
          {es.vault.unlock.biometric}
        </Button>
      )}
      {waitingBiometric && (
        <p
          role="status"
          className="flex w-full max-w-85 items-center justify-center gap-2 rounded-md border border-border bg-sidebar px-3 py-2"
        >
          <span className="size-2 rounded-full bg-accent" />
          {es.vault.unlock.waitingBiometric}
        </p>
      )}
      {canUseBiometric && (
        <p className="flex w-full max-w-85 items-center gap-2.5 text-xs text-fg-muted">
          <span className="h-px flex-1 bg-border" />
          {es.vault.unlock.or}
          <span className="h-px flex-1 bg-border" />
        </p>
      )}
      <form onSubmit={submit} className="flex w-full max-w-85 gap-2">
        <input
          autoFocus={!canUseBiometric}
          type="password"
          autoComplete="current-password"
          aria-label={es.vault.unlock.masterKey}
          placeholder={es.vault.unlock.masterKey}
          value={masterKey}
          className="min-w-0 flex-1 rounded border border-border bg-field px-2 py-1.5 text-fg"
          onChange={(event) => setMasterKey(event.target.value)}
        />
        <Button type="submit" disabled={busy || masterKey === ''}>
          {es.vault.unlock.submit}
        </Button>
      </form>
      {error && (
        <p role="alert" className="text-xs text-method-delete">
          {error}
        </p>
      )}
      <p className="text-xs text-fg-muted">
        {es.vault.unlock.visibleFor(sessionMinutes)} ·{' '}
        {onSettings && (
          <>
            <button type="button" className={LINK_CLASS} onClick={openSettings}>
              {es.vault.unlock.changeInSettings}
            </button>{' '}
            ·{' '}
          </>
        )}
        <button type="button" className={LINK_CLASS} onClick={onForgot}>
          {es.vault.unlock.forgot}
        </button>
      </p>
    </div>
  );
}

/** Asks for the key or Windows Hello when the unlock session ended. */
export function UnlockDialog({ onOpenSettings }: { onOpenSettings?: () => void }) {
  const { vault } = useStores();
  const [recovering, setRecovering] = useState(false);
  const cancel = () => vault.getState().cancelPrompt();

  if (recovering) {
    return <RecoverDialog onClose={() => setRecovering(false)} onReset={cancel} />;
  }
  return (
    <Dialog title={es.vault.unlock.unlockTitle} bare widthRem={30} onClose={cancel}>
      <UnlockForm onForgot={() => setRecovering(true)} onSettings={onOpenSettings} />
    </Dialog>
  );
}
