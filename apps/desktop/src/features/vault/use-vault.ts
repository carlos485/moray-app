import { useCallback, useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { useStores } from '../../state/stores-context';
import type { VaultStore } from '../../state/vault-store';
import { describeVaultError } from './vault-error-message';

const SECOND_MS = 1000;
const SECONDS_PER_MINUTE = 60;
const TIME_PAD = 2;
/** SPEC §5.6: the session also ends when the app stays minimized for more than a minute. */
const HIDDEN_LOCK_DELAY_MS = 60 * SECOND_MS;

export function useVault<Selected>(selector: (state: VaultStore) => Selected): Selected {
  return useStore(useStores().vault, selector);
}

export function formatCountdown(seconds: number): string {
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
  const rest = seconds % SECONDS_PER_MINUTE;
  return `${minutes}:${String(rest).padStart(TIME_PAD, '0')}`;
}

/** Seconds left of the unlock session, counting down between refreshes of the status. */
export function useSecondsLeft(): number {
  const { vault } = useStores();
  const status = useVault((state) => state.status);
  const statusAt = useVault((state) => state.statusAt);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!status.unlocked) return undefined;
    const timer = setInterval(() => setNow(Date.now()), SECOND_MS);
    return () => clearInterval(timer);
  }, [status.unlocked, statusAt]);

  const left = status.unlocked
    ? Math.max(0, status.secondsLeft - Math.floor((now - statusAt) / SECOND_MS))
    : 0;

  useEffect(() => {
    if (status.unlocked && left === 0) void vault.getState().refresh();
  }, [status.unlocked, left, vault]);

  return left;
}

/** Locks the vault when the window stays hidden (minimized) for more than a minute. */
export function useAutoLockWhenHidden(): void {
  const { vault } = useStores();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onVisibility = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (document.hidden) {
        timer = setTimeout(() => void vault.getState().lock(), HIDDEN_LOCK_DELAY_MS);
      } else {
        void vault.getState().refresh();
      }
    };
    // Windows may have ended the session while the window was in the background.
    const onFocus = () => void vault.getState().refresh();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      if (timer) clearTimeout(timer);
    };
  }, [vault]);
}

/** Runs a vault action keeping its busy flag and a readable error for the dialog. */
export function useVaultAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async (action: () => Promise<void>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (caught) {
      setError(describeVaultError(caught));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  return { busy, error, run, clearError: () => setError(null) };
}
