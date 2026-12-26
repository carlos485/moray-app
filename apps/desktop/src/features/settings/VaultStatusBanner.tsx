import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { LockIcon } from '../../ui/LockIcon';
import { formatCountdown, useSecondsLeft, useVault } from '../vault/use-vault';

export function VaultStatusBanner() {
  const { vault } = useStores();
  const unlocked = useVault((state) => state.status.unlocked);
  const secondsLeft = useSecondsLeft();
  const copy = es.vault.page;

  return (
    <div
      className={`flex items-center gap-2.5 rounded-md border px-3 py-2 ${
        unlocked ? 'border-ok/40 bg-ok/10' : 'border-border bg-sidebar'
      }`}
    >
      <LockIcon open={unlocked} />
      <p className="flex-1">
        <b className="font-semibold">{unlocked ? copy.unlocked : copy.locked}</b>
        {unlocked && ` · ${copy.locksIn(formatCountdown(secondsLeft))}`}
      </p>
      {unlocked ? (
        <Button onClick={() => void vault.getState().lock()}>{copy.lockNow}</Button>
      ) : (
        <Button onClick={() => void vault.getState().requestAccess('session')}>
          {copy.unlock}
        </Button>
      )}
    </div>
  );
}
