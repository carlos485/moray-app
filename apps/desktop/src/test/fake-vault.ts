import type { SealedValue, VaultCredential, VaultRecord, VaultStatus } from '../core/vault/types';
import type { SqlDatabase } from '../data/local/database';
import { VaultError, type VaultClient } from '../data/vault/vault-client';
import type { VaultRemote } from '../data/vault/vault-remote';
import { createVaultStore, type VaultStoreApi } from '../state/vault-store';
import { createMigratedDatabase } from './memory-database';

const RECORD: VaultRecord = {
  kdf: {
    algorithm: 'argon2id',
    memoryKib: 8,
    iterations: 1,
    parallelism: 1,
    salt: 'c2FsdA==',
    recoverySalt: 'c2FsdDI=',
  },
  wrappedKey: 'd3JhcHBlZA==',
  recoveryWrappedKey: 'cmVjb3Zlcnk=',
};

export const RECOVERY_CODE = 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01';
export const RENEWED_RECOVERY_CODE = '0000-1111-2222-3333-4444-5555';
export const MASTER_KEY = 'correct horse battery';

/** Plain-text stand-in for the encryption: enough to test flows, never used for real data. */
function fakeSeal(variableId: string, plaintext: string): SealedValue {
  return { ciphertext: btoa(`${variableId}:${plaintext}`), nonce: btoa('nonce') };
}

export interface FakeVaultClient extends VaultClient {
  state: VaultStatus;
  locked: number;
  forgotten: string[];
  lockWithSystem: boolean;
}

export function createFakeVaultClient(initial: Partial<VaultStatus> = {}): FakeVaultClient {
  const fake: FakeVaultClient = {
    state: {
      deviceOpen: false,
      unlocked: false,
      secondsLeft: 0,
      biometricAvailable: true,
      biometricEnabled: false,
      ...initial,
    },
    locked: 0,
    forgotten: [],
    lockWithSystem: true,
    status: async () => ({ ...fake.state }),
    create: async () => {
      fake.state = { ...fake.state, deviceOpen: true, unlocked: true, secondsLeft: 300 };
      return { record: RECORD, recoveryCode: RECOVERY_CODE };
    },
    open: async (_userId: string, credential: VaultCredential) => {
      if (
        credential.type !== 'biometric' &&
        credential.value !== MASTER_KEY &&
        credential.value !== RECOVERY_CODE
      ) {
        throw new VaultError({ kind: 'wrongKey' });
      }
      fake.state = { ...fake.state, deviceOpen: true, unlocked: true, secondsLeft: 300 };
    },
    unlockWithBiometric: async () => {
      fake.state = { ...fake.state, unlocked: true, secondsLeft: 300 };
    },
    enableBiometric: async () => {
      fake.state = { ...fake.state, biometricEnabled: true };
    },
    disableBiometric: async () => {
      fake.state = { ...fake.state, biometricEnabled: false };
    },
    lock: async () => {
      fake.locked += 1;
      fake.state = { ...fake.state, unlocked: false, secondsLeft: 0 };
    },
    setSessionMinutes: async () => undefined,
    setLockWithSystem: async (enabled) => {
      fake.lockWithSystem = enabled;
    },
    changeMasterKey: async () => {
      fake.state = { ...fake.state, deviceOpen: true, unlocked: true, secondsLeft: 300 };
      return RECORD;
    },
    renewRecoveryCode: async (_userId, _current, record) => ({
      record,
      recoveryCode: RENEWED_RECOVERY_CODE,
    }),
    forgetDevice: async (userId) => {
      fake.forgotten.push(userId);
      fake.state = { ...fake.state, deviceOpen: false, unlocked: false, biometricEnabled: false };
    },
    encrypt: async (_userId, variableId, plaintext) => {
      if (!fake.state.unlocked) throw new VaultError({ kind: 'locked' });
      return fakeSeal(variableId, plaintext);
    },
    reveal: async (_userId, variableId, sealed) => {
      if (!fake.state.unlocked) throw new VaultError({ kind: 'locked' });
      const decoded = atob(sealed.ciphertext);
      return decoded.slice(variableId.length + 1);
    },
  };
  return fake;
}

export function createFakeVaultRemote(initial: VaultRecord | null = null) {
  const remote: VaultRemote & { record: VaultRecord | null } = {
    record: initial,
    fetch: async () => remote.record,
    save: async (record) => {
      remote.record = record;
    },
    remove: async () => {
      remote.record = null;
    },
  };
  return remote;
}

export const FAKE_VAULT_RECORD = RECORD;

export async function createFakeVault(
  options: {
    client?: FakeVaultClient;
    remote?: ReturnType<typeof createFakeVaultRemote>;
    database?: SqlDatabase;
    userId?: string;
  } = {},
): Promise<{
  store: VaultStoreApi;
  client: FakeVaultClient;
  remote: ReturnType<typeof createFakeVaultRemote>;
  database: SqlDatabase;
}> {
  const client = options.client ?? createFakeVaultClient();
  const remote = options.remote ?? createFakeVaultRemote();
  const database = options.database ?? (await createMigratedDatabase());
  const store = createVaultStore({
    userId: options.userId ?? 'user-1',
    client,
    remote,
    database,
  });
  return { store, client, remote, database };
}
