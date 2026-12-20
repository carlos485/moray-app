import { useState, type FormEvent } from 'react';
import {
  MAX_SESSION_MINUTES,
  MIN_MASTER_KEY_LENGTH,
  MIN_SESSION_MINUTES,
} from '../../core/vault/types';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { AuthField } from '../auth/AuthField';
import { formatCountdown, useSecondsLeft, useVault, useVaultAction } from './use-vault';

type Mode = 'menu' | 'changeKey' | 'reset';

function ChangeKeyForm({ onDone }: { onDone: () => void }) {
  const { vault } = useStores();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const { busy, error, run } = useVaultAction();
  const canSubmit = current !== '' && next.length >= MIN_MASTER_KEY_LENGTH && !busy;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    const changed = await run(() =>
      vault.getState().changeMasterKey({ type: 'masterKey', value: current }, next),
    );
    if (changed) onDone();
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-3">
      <AuthField
        autoFocus
        type="password"
        autoComplete="current-password"
        label={es.vault.changeKey.current}
        value={current}
        onChange={(event) => setCurrent(event.target.value)}
      />
      <AuthField
        type="password"
        autoComplete="new-password"
        label={es.vault.changeKey.next}
        value={next}
        onChange={(event) => setNext(event.target.value)}
      />
      {next !== '' && next.length < MIN_MASTER_KEY_LENGTH && (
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
        <Button onClick={onDone}>{es.common.cancel}</Button>
        <Button type="submit" variant="primary" disabled={!canSubmit}>
          {es.vault.changeKey.submit}
        </Button>
      </div>
    </form>
  );
}

function ResetForm({ onDone }: { onDone: () => void }) {
  const { vault, data } = useStores();
  const { busy, error, run } = useVaultAction();

  const reset = async () => {
    const done = await run(async () => {
      await vault.getState().resetVault();
      // The cleared values must disappear from the screens that already loaded them.
      await data.getState().loadCollections();
      await Promise.all(
        Object.keys(data.getState().contents).map((id) => data.getState().loadContent(id)),
      );
    });
    if (done) onDone();
  };

  return (
    <div className="flex flex-col gap-3">
      <p>{es.vault.reset.body}</p>
      {error && (
        <p role="alert" className="text-xs text-method-delete">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button onClick={onDone}>{es.common.cancel}</Button>
        <Button variant="danger" disabled={busy} onClick={() => void reset()}>
          {es.vault.reset.confirm}
        </Button>
      </div>
    </div>
  );
}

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

const TITLES: Record<Mode, string> = {
  menu: es.vault.menu.title,
  changeKey: es.vault.changeKey.title,
  reset: es.vault.reset.title,
};

export function VaultMenuDialog({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<Mode>('menu');
  const secondsLeft = useSecondsLeft();

  return (
    <Dialog
      title={`${TITLES[mode]}${mode === 'menu' && secondsLeft > 0 ? ` · ${formatCountdown(secondsLeft)}` : ''}`}
      onClose={onClose}
      footer={mode === 'menu' ? <Button onClick={onClose}>{es.common.close}</Button> : undefined}
    >
      {mode === 'menu' && <MenuBody onMode={setMode} />}
      {mode === 'changeKey' && <ChangeKeyForm onDone={() => setMode('menu')} />}
      {mode === 'reset' && <ResetForm onDone={() => setMode('menu')} />}
    </Dialog>
  );
}
