import { useCallback, useState } from 'react';
import type { SealedValue } from '../../core/vault/types';
import { VaultError } from '../../data/vault/vault-client';
import { useStores } from '../../state/stores-context';
import type { PromptSubject } from '../../state/vault-store';
import { describeVaultError } from './vault-error-message';

interface ExistingProtected {
  isProtected: boolean;
  sealed?: SealedValue | null;
}

export interface ProtectedValueController {
  value: string;
  setValue: (value: string) => void;
  /** The stored value is still sealed: it cannot be shown or edited until unlocked. */
  locked: boolean;
  unlock: () => Promise<boolean>;
  /** Encrypts the value for saving; asks for the unlock session when it is not running. */
  seal: () => Promise<SealedValue | null>;
  error: string | null;
}

/**
 * Value editing for a variable that is, or is about to become, protected (SPEC §5.6).
 * Reading, editing or unprotecting an existing protected value needs an unlock session.
 */
export function useProtectedValue(
  variableId: string,
  existing: ExistingProtected | undefined,
  initialValue: string,
  subject?: PromptSubject,
): ProtectedValueController {
  const { vault } = useStores();
  const sealedBefore = existing?.isProtected ? (existing.sealed ?? null) : null;
  const [value, setValue] = useState(initialValue);
  const [revealed, setRevealed] = useState(sealedBefore === null);
  const [error, setError] = useState<string | null>(null);

  const reveal = useCallback(async (): Promise<boolean> => {
    if (sealedBefore === null) return true;
    try {
      setValue(await vault.getState().reveal(variableId, sealedBefore));
      setRevealed(true);
      setError(null);
      return true;
    } catch (caught) {
      setError(describeVaultError(caught));
      return false;
    }
  }, [vault, variableId, sealedBefore]);

  const unlock = useCallback(async (): Promise<boolean> => {
    if (revealed) return true;
    try {
      if (!(await vault.getState().requestAccess('session', subject))) return false;
    } catch (caught) {
      setError(describeVaultError(caught));
      return false;
    }
    return reveal();
  }, [revealed, vault, reveal, subject]);

  const seal = useCallback(async (): Promise<SealedValue | null> => {
    if (!revealed) return sealedBefore;
    if (value === '') return null;
    if (!(await vault.getState().requestAccess('session'))) {
      throw new VaultError({ kind: 'locked' });
    }
    return vault.getState().encrypt(variableId, value);
  }, [revealed, sealedBefore, value, vault, variableId]);

  return { value, setValue, locked: !revealed, unlock, seal, error };
}
