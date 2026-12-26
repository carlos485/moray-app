import { useState } from 'react';
import { MAX_SESSION_MINUTES, MIN_SESSION_MINUTES } from '../../core/vault/types';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { ChangeKeyDialog } from './ChangeKeyDialog';
import { ResetVaultDialog } from './ResetVaultDialog';
import { formatCountdown, useSecondsLeft, useVault, useVaultAction } from './use-vault';

type Mode = 'menu' | 'changeKey' | 'reset';

function MenuBody({ onMode }: { onMode: (mode: Mode) => void }) {
  const { vault } = useStores();
  const status = useVault((state) => state.status);
  const sessionMinutes = useVault((state) => state.sessionMinutes);
  const { busy, error, run } = useVaultAction();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        {status.unlocked ? (
          <Button disabled={busy} onClick={() => void run(() => vault.getState().lock())}>
            {es.vault.menu.lockNow}
          </Button>
        ) : (
          <Button variant="primary" onClick={() => void vault.getState().requestAccess('session')}>
            {es.vault.menu.unlock}
          </Button>
        )}
      </div>
      <label className="flex items-center justify-between gap-3">
        {es.vault.menu.sessionMinutes}
        <input
          type="number"
          min={MIN_SESSION_MINUTES}
          max={MAX_SESSION_MINUTES}
          value={sessionMinutes}
          className="w-16 rounded border border-border-strong bg-field px-2 py-1"
          onChange={(event) =>
            void run(() => vault.getState().setSessionMinutes(Number(event.target.value)))
          }
        />
      </label>
      {status.biometricAvailable && (
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={status.biometricEnabled}
            disabled={busy || (!status.biometricEnabled && !status.unlocked)}
            onChange={(event) =>
              void run(() => vault.getState().setBiometric(event.target.checked))
            }
          />
          {es.vault.menu.biometric}
        </label>
      )}
      {error && (
        <p role="alert" className="text-xs text-method-delete">
          {error}
        </p>
      )}
      <div className="flex gap-2 border-t border-border pt-3">
        <Button onClick={() => onMode('changeKey')}>{es.vault.menu.changeKey}</Button>
        <Button variant="danger" onClick={() => onMode('reset')}>
          {es.vault.menu.reset}
        </Button>
      </div>
    </div>
  );
}

export function VaultMenuDialog({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<Mode>('menu');
  const secondsLeft = useSecondsLeft();
  const countdown = secondsLeft > 0 ? ` · ${formatCountdown(secondsLeft)}` : '';
  const backToMenu = () => setMode('menu');

  return (
    <>
      <Dialog
        title={`${es.vault.menu.title}${countdown}`}
        onClose={onClose}
        footer={<Button onClick={onClose}>{es.common.close}</Button>}
      >
        <MenuBody onMode={setMode} />
      </Dialog>
      {mode === 'changeKey' && <ChangeKeyDialog onClose={backToMenu} />}
      {mode === 'reset' && <ResetVaultDialog onClose={backToMenu} />}
    </>
  );
}
