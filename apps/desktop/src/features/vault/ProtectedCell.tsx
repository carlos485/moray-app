import type { SealedValue } from '../../core/vault/types';
import { es } from '../../i18n/es';
import { useVault } from './use-vault';

/** Value cell of a protected variable in a list: never the value, only why it is hidden. */
export function ProtectedCell({ sealed }: { sealed: SealedValue | null | undefined }) {
  const deviceOpen = useVault((state) => state.status.deviceOpen);

  if (!sealed) return <span className="text-fg-muted">{es.vault.noValueOnThisComputer}</span>;
  return (
    <span className="text-fg-muted">
      {deviceOpen ? es.vault.lockedValue : `🔒 ${es.vault.lockedOnThisComputer}`}
    </span>
  );
}
