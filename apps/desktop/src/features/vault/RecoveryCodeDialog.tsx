import { useState } from 'react';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { LockIllustration } from '../../ui/watercolor/Details';
import { useVault, useVaultAction } from './use-vault';

const SESSION_CHOICES = [1, 5, 15, 30];
const RECOVERY_FILE_NAME = 'moray-recovery-code.txt';

function sessionOptions(current: number): number[] {
  return SESSION_CHOICES.includes(current)
    ? SESSION_CHOICES
    : [...SESSION_CHOICES, current].sort((a, b) => a - b);
}

/** Saves the code as a text file through the browser's download, nothing is stored by the app. */
function downloadCode(code: string): void {
  const url = URL.createObjectURL(new Blob([`${code}\n`], { type: 'text/plain' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = RECOVERY_FILE_NAME;
  link.click();
  URL.revokeObjectURL(url);
}

/** Step 2 of the wizard: the recovery code is shown once, then Windows Hello and the session. */
export function RecoveryCodeDialog({ code }: { code: string }) {
  const { vault } = useStores();
  const biometricAvailable = useVault((state) => state.status.biometricAvailable);
  const sessionMinutes = useVault((state) => state.sessionMinutes);
  /** A replaced code has nothing else to set up. */
  const isNew = useVault((state) => state.recoveryCodeIsNew);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [enableBiometric, setEnableBiometric] = useState(biometricAvailable);
  const [minutes, setMinutes] = useState(sessionMinutes);
  const { busy, error, run } = useVaultAction();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const finish = async () => {
    if (!isNew) return vault.getState().dismissRecoveryCode();
    await vault.getState().setSessionMinutes(minutes);
    // A refused biometric prompt must not trap the user on this screen: the code is saved.
    if (enableBiometric) await run(() => vault.getState().setBiometric(true));
    vault.getState().dismissRecoveryCode();
  };

  return (
    <Dialog
      title={isNew ? es.vault.wizard.title : es.vault.recoveryCode.renewedTitle}
      aside={isNew ? es.vault.wizard.step(2) : undefined}
      widthRem={40}
      onClose={() => undefined}
      footer={
        <Button variant="primary" disabled={!saved || busy} onClick={() => void finish()}>
          {es.vault.wizard.finish}
        </Button>
      }
    >
      <div className="flex gap-5 py-1">
        <LockIllustration />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div>
            <h3 className="mb-1 text-[17px] font-semibold">{es.vault.recoveryCode.title}</h3>
            <p className="leading-[19px] text-fg-muted">{es.vault.recoveryCode.body}</p>
          </div>
          <ul
            aria-label={es.vault.recoveryCode.title}
            className="flex flex-wrap gap-1.5 font-mono text-[15px] tracking-[0.08em]"
          >
            {code.split('-').map((group, index) => (
              <li key={index} className="rounded border border-border bg-field px-2 py-1.5">
                {group}
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-2">
            <Button onClick={() => void copy()}>{es.vault.recoveryCode.copy}</Button>
            <Button onClick={() => downloadCode(code)}>{es.vault.recoveryCode.download}</Button>
            {copied && (
              <span role="status" className="text-xs text-fg-muted">
                {es.vault.recoveryCode.copied}
              </span>
            )}
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={saved}
              onChange={(event) => setSaved(event.target.checked)}
            />
            {es.vault.recoveryCode.confirm}
          </label>
          {isNew && <hr className="border-border" />}
          {isNew && biometricAvailable && (
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <div className="font-medium">{es.vault.recoveryCode.useBiometric}</div>
                <div className="text-xs text-fg-muted">{es.vault.recoveryCode.biometricHint}</div>
              </div>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={enableBiometric}
                  onChange={(event) => setEnableBiometric(event.target.checked)}
                />
                {es.vault.recoveryCode.activate}
              </label>
            </div>
          )}
          {isNew && (
            <label className="flex items-center gap-2 text-fg-muted">
              {es.vault.recoveryCode.keepUnlocked}
              <select
                value={minutes}
                className="rounded border border-border bg-field px-2 py-1 text-fg"
                onChange={(event) => setMinutes(Number(event.target.value))}
              >
                {sessionOptions(sessionMinutes).map((option) => (
                  <option key={option} value={option}>
                    {es.vault.recoveryCode.minutes(option)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {error && (
            <p role="alert" className="text-xs text-method-delete">
              {error}
            </p>
          )}
        </div>
      </div>
    </Dialog>
  );
}
