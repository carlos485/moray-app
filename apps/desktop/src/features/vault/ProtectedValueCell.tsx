import { useEffect, useState } from 'react';
import type { SealedValue } from '../../core/vault/types';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { LockIcon } from '../../ui/LockIcon';
import { describeVaultError } from './vault-error-message';
import { useVault } from './use-vault';

interface ProtectedValueCellProps {
  variableId: string;
  name: string;
  location: string;
  sealed: SealedValue | null | undefined;
}

/** Mounted only during an unlock session, so locking discards the plain value with it. */
function RevealedValue({
  variableId,
  name,
  sealed,
}: {
  variableId: string;
  name: string;
  sealed: SealedValue;
}) {
  const { vault } = useStores();
  const [value, setValue] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    vault
      .getState()
      .reveal(variableId, sealed)
      .then((plain) => {
        if (current) setValue(plain);
      })
      .catch((caught: unknown) => {
        if (current) setError(describeVaultError(caught));
      });
    return () => {
      current = false;
    };
  }, [vault, variableId, sealed]);

  if (error) return <span className="text-method-delete">{error}</span>;
  if (value === null) return <span className="text-fg-muted">{es.variables.masked}</span>;
  return (
    <span className="inline-flex items-center gap-2">
      <input
        readOnly
        value={value}
        aria-label={`${es.variables.value}: ${name}`}
        className="w-56 rounded-md border border-accent bg-field px-2 py-0.5 font-mono text-[12.5px]"
      />
      <button
        type="button"
        className="text-xs text-accent hover:underline"
        onClick={() => void navigator.clipboard.writeText(value)}
      >
        {es.variables.copy}
        <span className="sr-only">: {name}</span>
      </button>
    </span>
  );
}

/** Value of a protected variable in the table: in clear only while the vault is unlocked. */
export function ProtectedValueCell({
  variableId,
  name,
  location,
  sealed,
}: ProtectedValueCellProps) {
  const { vault } = useStores();
  const unlocked = useVault((state) => state.status.unlocked);
  const deviceOpen = useVault((state) => state.status.deviceOpen);

  if (!sealed) return <span className="text-fg-muted">{es.vault.noValueOnThisComputer}</span>;
  if (unlocked) return <RevealedValue variableId={variableId} name={name} sealed={sealed} />;
  return (
    <span className="inline-flex items-center gap-2">
      <span className={deviceOpen ? 'font-mono text-fg-muted' : 'text-fg-muted'}>
        {deviceOpen ? es.variables.masked : es.vault.lockedOnThisComputer}
      </span>
      <button
        type="button"
        className="inline-flex items-center gap-1.5 rounded border border-border-strong px-2 text-xs hover:bg-chip"
        onClick={() => void vault.getState().requestAccess('session', { name, location })}
      >
        <LockIcon />
        {es.vault.unlockValue}
        <span className="sr-only">: {name}</span>
      </button>
    </span>
  );
}
