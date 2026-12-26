import { useState } from 'react';
import type { VaultCredential } from '../../core/vault/types';
import { es } from '../../i18n/es';
import { useVault } from './use-vault';

/**
 * How the user proves who they are before the vault is rewrapped: Windows Hello when this
 * computer can use it, or the current master key.
 */
export function useIdentityProof() {
  const canUseHello = useVault(
    (state) =>
      state.status.deviceOpen &&
      state.status.biometricEnabled &&
      state.details?.canVerifyKey === true,
  );
  const [preferKey, setPreferKey] = useState(false);
  const [current, setCurrent] = useState('');
  const withHello = canUseHello && !preferKey;
  const credential: VaultCredential = withHello
    ? { type: 'biometric', reason: es.vault.biometricUnlockReason }
    : { type: 'masterKey', value: current };

  return {
    canUseHello,
    withHello,
    current,
    setCurrent,
    toggleMethod: () => setPreferKey((value) => !value),
    isReady: withHello || current !== '',
    credential,
  };
}

export type IdentityProof = ReturnType<typeof useIdentityProof>;
