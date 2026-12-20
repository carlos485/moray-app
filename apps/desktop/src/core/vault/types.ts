export const MIN_MASTER_KEY_LENGTH = 12;
export const MIN_SESSION_MINUTES = 1;
export const MAX_SESSION_MINUTES = 30;
export const DEFAULT_SESSION_MINUTES = 5;

/** A protected value as stored locally and on the server: base64 text, never plaintext. */
export interface SealedValue {
  ciphertext: string;
  nonce: string;
}

export interface VaultRecord {
  kdf: {
    algorithm: string;
    memoryKib: number;
    iterations: number;
    parallelism: number;
    salt: string;
    recoverySalt: string;
  };
  wrappedKey: string;
  recoveryWrappedKey: string;
}

export type VaultCredential =
  { type: 'masterKey'; value: string } | { type: 'recoveryCode'; value: string };

export interface VaultStatus {
  /** The vault key is stored on this computer, so requests can use protected values. */
  deviceOpen: boolean;
  /** An unlock session is running. */
  unlocked: boolean;
  secondsLeft: number;
  biometricAvailable: boolean;
  biometricEnabled: boolean;
}

export type VaultFailure =
  | { kind: 'weakMasterKey'; minLength: number }
  | { kind: 'wrongKey' }
  | { kind: 'corruptData' }
  | { kind: 'notOpen' }
  | { kind: 'locked' }
  | { kind: 'biometricUnavailable' }
  | { kind: 'biometricDenied' }
  | { kind: 'storage'; message: string }
  | { kind: 'offline' }
  | { kind: 'noVaultRecord' };
