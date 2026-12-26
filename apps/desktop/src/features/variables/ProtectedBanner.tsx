import type { VariableRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { LockIcon } from '../../ui/LockIcon';
import { formatCountdown, useSecondsLeft, useVault } from '../vault/use-vault';

/** «a», «a y b» or «a, b y c». */
function listNames(names: string[]): string {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

/** Says whether the protected values of the scope are locked, and offers the other state. */
export function ProtectedBanner({
  variables,
  location,
}: {
  variables: VariableRecord[];
  location: string;
}) {
  const { vault } = useStores();
  const unlocked = useVault((state) => state.status.unlocked);
  const secondsLeft = useSecondsLeft();
  const sealed = variables.filter((variable) => variable.isProtected && variable.sealed);

  if (sealed.length === 0) return null;
  const subject = { name: listNames(sealed.map((variable) => variable.key)), location };
  if (unlocked) {
    return (
      <div className="flex items-center gap-2.5 rounded-md border border-ok bg-ok/10 px-3 py-2 text-ok">
        <LockIcon open />
        <span role="status" className="flex-1">
          {es.variables.unlockedBanner(formatCountdown(secondsLeft))}
        </span>
        <Button className="border border-ok" onClick={() => void vault.getState().lock()}>
          {es.variables.lockNow}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2.5 rounded-md border border-border bg-sidebar px-3 py-2">
      <span className="text-accent">
        <LockIcon />
      </span>
      <span className="flex-1">{es.variables.lockedBanner(sealed.length)}</span>
      <Button
        className="border border-border-strong"
        onClick={() => void vault.getState().requestAccess('session', subject)}
      >
        {es.variables.unlockToSee}
      </Button>
    </div>
  );
}
