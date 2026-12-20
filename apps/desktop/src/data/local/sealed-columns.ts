import type { SealedValue } from '../../core/vault/types';

/** What a protected variable stores: no plaintext, only the sealed value. */
export interface StoredValue {
  value: string;
  valueCiphertext: string | null;
  nonce: string | null;
}

export function toSealed(ciphertext: string | null, nonce: string | null): SealedValue | null {
  return ciphertext !== null && nonce !== null ? { ciphertext, nonce } : null;
}

/** A protected variable never persists plaintext; any other variable never keeps a sealed value. */
export function toStoredValue(variable: {
  value: string;
  isProtected: boolean;
  sealed?: SealedValue | null;
}): StoredValue {
  if (!variable.isProtected) return { value: variable.value, valueCiphertext: null, nonce: null };
  return {
    value: '',
    valueCiphertext: variable.sealed?.ciphertext ?? null,
    nonce: variable.sealed?.nonce ?? null,
  };
}
