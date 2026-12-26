import { invoke } from '@tauri-apps/api/core';
import type {
  SealedValue,
  VaultCredential,
  VaultFailure,
  VaultRecord,
  VaultStatus,
} from '../../core/vault/types';

export interface CreatedVault {
  record: VaultRecord;
  /** Shown once; Rust keeps no copy of it. */
  recoveryCode: string;
}

/** Everything the UI may ask of the vault. Key material and plaintext stay in Rust. */
export interface VaultClient {
  status(userId: string): Promise<VaultStatus>;
  create(userId: string, masterKey: string): Promise<CreatedVault>;
  open(userId: string, credential: VaultCredential, record: VaultRecord): Promise<void>;
  unlockWithBiometric(userId: string, reason: string): Promise<void>;
  enableBiometric(userId: string, reason: string): Promise<void>;
  disableBiometric(userId: string): Promise<void>;
  lock(): Promise<void>;
  setSessionMinutes(minutes: number): Promise<void>;
  /** Whether locking or suspending the computer ends the unlock session. */
  setLockWithSystem(enabled: boolean): Promise<void>;
  changeMasterKey(
    userId: string,
    current: VaultCredential,
    newMasterKey: string,
    record: VaultRecord,
  ): Promise<VaultRecord>;
  renewRecoveryCode(
    userId: string,
    current: VaultCredential,
    record: VaultRecord,
  ): Promise<CreatedVault>;
  forgetDevice(userId: string): Promise<void>;
  encrypt(userId: string, variableId: string, plaintext: string): Promise<SealedValue>;
  reveal(userId: string, variableId: string, sealed: SealedValue): Promise<string>;
}

export class VaultError extends Error {
  constructor(readonly failure: VaultFailure) {
    super(failure.kind);
    this.name = 'VaultError';
  }
}

function isVaultFailure(value: unknown): value is VaultFailure {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { kind?: unknown }).kind === 'string'
  );
}

async function call<Result>(command: string, args: Record<string, unknown> = {}): Promise<Result> {
  try {
    return await invoke<Result>(command, args);
  } catch (error) {
    if (isVaultFailure(error)) throw new VaultError(error);
    throw new VaultError({ kind: 'storage', message: String(error) });
  }
}

export const tauriVaultClient: VaultClient = {
  status: (userId) => call('vault_status', { userId }),
  create: (userId, masterKey) => call('vault_create', { userId, masterKey }),
  open: (userId, credential, record) => call('vault_open', { userId, credential, record }),
  unlockWithBiometric: (userId, reason) => call('vault_unlock_biometric', { userId, reason }),
  enableBiometric: (userId, reason) => call('vault_enable_biometric', { userId, reason }),
  disableBiometric: (userId) => call('vault_disable_biometric', { userId }),
  lock: () => call('vault_lock'),
  setSessionMinutes: (minutes) => call('vault_set_session_minutes', { minutes }),
  setLockWithSystem: (enabled) => call('vault_set_lock_with_system', { enabled }),
  changeMasterKey: (userId, current, newMasterKey, record) =>
    call('vault_change_master_key', { userId, current, newMasterKey, record }),
  renewRecoveryCode: (userId, current, record) =>
    call('vault_renew_recovery_code', { userId, current, record }),
  forgetDevice: (userId) => call('vault_forget_device', { userId }),
  encrypt: (userId, variableId, plaintext) =>
    call('vault_encrypt', { userId, variableId, plaintext }),
  reveal: (userId, variableId, sealed) => call('vault_reveal', { userId, variableId, sealed }),
};

const UNAVAILABLE = new VaultError({ kind: 'storage', message: 'The vault is not available.' });

/** For runs without an account (tests, previews): nothing can be protected. */
export const unavailableVaultClient: VaultClient = {
  status: async () => ({
    deviceOpen: false,
    unlocked: false,
    secondsLeft: 0,
    biometricAvailable: false,
    biometricEnabled: false,
  }),
  create: () => Promise.reject(UNAVAILABLE),
  open: () => Promise.reject(UNAVAILABLE),
  unlockWithBiometric: () => Promise.reject(UNAVAILABLE),
  enableBiometric: () => Promise.reject(UNAVAILABLE),
  disableBiometric: () => Promise.resolve(),
  lock: () => Promise.resolve(),
  setSessionMinutes: () => Promise.resolve(),
  setLockWithSystem: () => Promise.resolve(),
  changeMasterKey: () => Promise.reject(UNAVAILABLE),
  renewRecoveryCode: () => Promise.reject(UNAVAILABLE),
  forgetDevice: () => Promise.resolve(),
  encrypt: () => Promise.reject(UNAVAILABLE),
  reveal: () => Promise.reject(UNAVAILABLE),
};
