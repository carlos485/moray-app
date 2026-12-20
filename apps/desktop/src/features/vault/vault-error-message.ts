import type { VaultFailure } from '../../core/vault/types';
import { VaultError } from '../../data/vault/vault-client';
import { es } from '../../i18n/es';

/** Every message says what happened and what to do next (SPEC §14). */
export function vaultFailureMessage(failure: VaultFailure): string {
  const errors = es.vault.errors;
  switch (failure.kind) {
    case 'wrongKey':
      return errors.wrongKey;
    case 'weakMasterKey':
      return errors.weakMasterKey(failure.minLength);
    case 'offline':
      return errors.offline;
    case 'notOpen':
      return errors.notOpen;
    case 'locked':
      return errors.locked;
    case 'biometricUnavailable':
      return errors.biometricUnavailable;
    case 'biometricDenied':
      return errors.biometricDenied;
    case 'corruptData':
      return errors.corruptData;
    case 'noVaultRecord':
      return errors.noVaultRecord;
    case 'storage':
      return errors.storage(failure.message);
  }
}

export function describeVaultError(error: unknown): string {
  return error instanceof VaultError
    ? vaultFailureMessage(error.failure)
    : es.vault.errors.storage(String(error));
}
