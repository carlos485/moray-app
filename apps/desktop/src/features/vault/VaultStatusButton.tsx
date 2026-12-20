import { es } from '../../i18n/es';
import { useCollectionData, useStores } from '../../state/stores-context';
import { LockIcon } from '../../ui/LockIcon';
import { formatCountdown, useSecondsLeft, useVault } from './use-vault';

const PILL_CLASS = 'flex items-center gap-1.5 rounded-[3px] px-1.5 py-px';

function useHasProtectedValues(): boolean {
  const contents = useCollectionData((state) => state.contents);
  const customVariables = useCollectionData((state) => state.customVariables);
  const inCollections = Object.values(contents).some((content) =>
    content.variables.some((variable) => variable.isProtected && variable.sealed),
  );
  return (
    inCollections || customVariables.some((variable) => variable.isProtected && variable.sealed)
  );
}

/**
 * Status bar lock (SPEC §5.6, design «Variables protegidas en la interfaz»): locked, unlocked with
 * the time left, or not open on this computer yet. Clicking unlocks, locks, or asks for the key.
 */
export function VaultStatusButton() {
  const { vault } = useStores();
  const deviceOpen = useVault((state) => state.status.deviceOpen);
  const unlocked = useVault((state) => state.status.unlocked);
  const secondsLeft = useSecondsLeft();
  const hasProtectedValues = useHasProtectedValues();

  if (deviceOpen && unlocked) {
    return (
      <button
        type="button"
        className={`${PILL_CLASS} bg-ok/15 text-ok`}
        onClick={() => void vault.getState().lock()}
      >
        <LockIcon open />
        {es.vault.status.unlocked(formatCountdown(secondsLeft))}
      </button>
    );
  }
  if (deviceOpen) {
    return (
      <button
        type="button"
        className={`${PILL_CLASS} hover:text-fg`}
        onClick={() => void vault.getState().requestAccess('session')}
      >
        <LockIcon />
        {es.vault.status.locked}
      </button>
    );
  }
  if (!hasProtectedValues) return null;
  return (
    <button
      type="button"
      className={`${PILL_CLASS} bg-warn/15 text-warn`}
      onClick={() => void vault.getState().requestAccess('device')}
    >
      <LockIcon />
      {es.vault.status.notOpen}
    </button>
  );
}
