import { createStore, type StoreApi } from 'zustand/vanilla';
import {
  DEFAULT_SESSION_MINUTES,
  MAX_SESSION_MINUTES,
  MIN_SESSION_MINUTES,
  type SealedValue,
  type VaultCredential,
  type VaultRecord,
  type VaultStatus,
} from '../core/vault/types';
import type { SqlDatabase } from '../data/local/database';
import { clearProtectedValues } from '../data/local/repositories/variables';
import { getUiState, setUiState } from '../data/local/repositories/ui-state';
import { RemoteError } from '../data/sync/remote';
import { VaultError, type VaultClient } from '../data/vault/vault-client';
import type { VaultRemote } from '../data/vault/vault-remote';
import { es } from '../i18n/es';

const RECORD_KEY = 'vault_record';
const SESSION_MINUTES_KEY = 'vault_session_minutes';
const LOCK_WITH_SYSTEM_KEY = 'vault_lock_with_system';
const VERIFY_ON_COPY_KEY = 'vault_verify_on_copy';
/** Local only: when each protected value last went out in a request. */
const LAST_USED_KEY = 'vault_last_used';

/** `device`: the vault key must be on this computer (enough to send). `session`: also unlocked. */
export type AccessLevel = 'device' | 'session';

/** What the user is trying to see, so the unlock dialog can say it. */
export interface PromptSubject {
  name: string;
  location: string;
}

export interface VaultPrompt {
  subject?: PromptSubject;
  /** `setup` creates the vault; `master` asks for the key (and offers biometrics or recovery). */
  kind: 'setup' | 'master';
  level: AccessLevel;
}

export interface VaultDetails {
  createdAt: string | null;
  masterKeyChangedAt: string | null;
  recoveryCodeAt: string | null;
  /** The record can check this computer's key, so Windows Hello can stand in for the key. */
  canVerifyKey: boolean;
}

export interface VaultStore {
  userId: string;
  status: VaultStatus;
  /** When `status` was read, to run the countdown between refreshes. */
  statusAt: number;
  sessionMinutes: number;
  lockWithSystem: boolean;
  /** Ask for Windows Hello or the master key again before copying values out. */
  verifyOnCopy: boolean;
  /** ISO date of the last send that used each variable, by id. */
  lastUsed: Record<string, string>;
  prompt: VaultPrompt | null;
  /** Shown once after creating the vault, then forgotten. */
  recoveryCode: string | null;
  /** Whether `recoveryCode` comes from creating the vault or replaces an older one. */
  recoveryCodeIsNew: boolean;
  /** What is known about the vault without opening it; `null` when there is none. */
  details: VaultDetails | null;
  loadDetails: () => Promise<void>;
  initialize: () => Promise<void>;
  refresh: () => Promise<void>;
  /** Resolves `true` once the vault reached `level`, `false` if the user gave up. */
  requestAccess: (level: AccessLevel, subject?: PromptSubject) => Promise<boolean>;
  cancelPrompt: () => void;
  dismissRecoveryCode: () => void;
  createVault: (masterKey: string) => Promise<void>;
  unlockWithMasterKey: (masterKey: string) => Promise<void>;
  unlockWithRecoveryCode: (code: string, newMasterKey: string) => Promise<void>;
  unlockWithBiometric: () => Promise<void>;
  changeMasterKey: (
    current: VaultCredential,
    newMasterKey: string,
    renewCode?: boolean,
  ) => Promise<void>;
  renewRecoveryCode: (current: VaultCredential) => Promise<void>;
  setBiometric: (enabled: boolean) => Promise<void>;
  setSessionMinutes: (minutes: number) => Promise<void>;
  setLockWithSystem: (enabled: boolean) => Promise<void>;
  setVerifyOnCopy: (enabled: boolean) => Promise<void>;
  recordUse: (variableIds: string[]) => Promise<void>;
  lock: () => Promise<void>;
  /** Erases the protected values and the vault; the variable definitions stay. */
  resetVault: () => Promise<void>;
  encrypt: (variableId: string, plaintext: string) => Promise<SealedValue>;
  reveal: (variableId: string, sealed: SealedValue) => Promise<string>;
}

export type VaultStoreApi = StoreApi<VaultStore>;

export interface VaultStoreDependencies {
  userId: string;
  client: VaultClient;
  /** `null` when there is no account: the vault cannot be created or opened elsewhere. */
  remote: VaultRemote | null;
  database: SqlDatabase;
}

const CLOSED_STATUS: VaultStatus = {
  deviceOpen: false,
  unlocked: false,
  secondsLeft: 0,
  biometricAvailable: false,
  biometricEnabled: false,
};

function clampMinutes(minutes: number): number {
  return Math.min(MAX_SESSION_MINUTES, Math.max(MIN_SESSION_MINUTES, Math.round(minutes)));
}

/** Server failures reach the UI as vault failures, so dialogs handle one error type. */
async function viaRemote<Result>(action: () => Promise<Result>): Promise<Result> {
  try {
    return await action();
  } catch (error) {
    if (error instanceof RemoteError) throw new VaultError({ kind: 'offline' });
    throw error;
  }
}

function detailsOf({ kdf }: VaultRecord): VaultDetails {
  return {
    createdAt: kdf.createdAt ?? null,
    masterKeyChangedAt: kdf.masterKeyChangedAt ?? null,
    recoveryCodeAt: kdf.recoveryCodeAt ?? null,
    canVerifyKey: kdf.keyCheck !== undefined,
  };
}

type DateField = 'createdAt' | 'masterKeyChangedAt' | 'recoveryCodeAt';

function stamped(record: VaultRecord, fields: readonly DateField[]): VaultRecord {
  const now = new Date().toISOString();
  return {
    ...record,
    kdf: { ...record.kdf, ...Object.fromEntries(fields.map((field) => [field, now])) },
  };
}

function reached(level: AccessLevel, status: VaultStatus): boolean {
  return level === 'device' ? status.deviceOpen : status.unlocked;
}

/** The settings of this computer, applied to the vault before anything uses it. */
async function loadPreferences(database: SqlDatabase, client: VaultClient) {
  const minutes = await getUiState<number>(database, SESSION_MINUTES_KEY);
  const sessionMinutes = clampMinutes(minutes ?? DEFAULT_SESSION_MINUTES);
  const lockWithSystem = (await getUiState<boolean>(database, LOCK_WITH_SYSTEM_KEY)) ?? true;
  await client.setSessionMinutes(sessionMinutes);
  await client.setLockWithSystem(lockWithSystem);
  return {
    sessionMinutes,
    lockWithSystem,
    verifyOnCopy: (await getUiState<boolean>(database, VERIFY_ON_COPY_KEY)) ?? false,
    lastUsed: (await getUiState<Record<string, string>>(database, LAST_USED_KEY)) ?? {},
  };
}

export function createVaultStore(dependencies: VaultStoreDependencies): VaultStoreApi {
  const { userId, client, remote, database } = dependencies;
  let record: VaultRecord | null = null;
  let pendingLevel: AccessLevel | null = null;
  let waiters: Array<(granted: boolean) => void> = [];
  let initialization: Promise<void> | null = null;

  return createStore<VaultStore>((set, get) => {
    const settle = (granted: boolean) => {
      const finished = waiters;
      waiters = [];
      pendingLevel = null;
      set({ prompt: null });
      finished.forEach((resolve) => resolve(granted));
    };

    const loadRecord = async (): Promise<VaultRecord | null> => {
      if (record) return record;
      record = await getUiState<VaultRecord>(database, RECORD_KEY);
      if (record || !remote) return record;
      record = await viaRemote(() => remote.fetch());
      if (record) await setUiState(database, RECORD_KEY, record);
      return record;
    };

    const requireRecord = async (): Promise<VaultRecord> => {
      const loaded = await loadRecord();
      if (!loaded) throw new VaultError({ kind: 'noVaultRecord' });
      return loaded;
    };

    const keepRecord = async (updated: VaultRecord) => {
      record = updated;
      await setUiState(database, RECORD_KEY, updated);
      set({ details: detailsOf(updated) });
    };

    /** Before rewrapping: the cached record may be older than another computer's change. */
    const latestRecord = async (): Promise<VaultRecord> => {
      if (!remote) return requireRecord();
      const fetched = await viaRemote(() => remote.fetch());
      if (!fetched) throw new VaultError({ kind: 'noVaultRecord' });
      await keepRecord(fetched);
      return fetched;
    };

    const refresh = async () => {
      const status = await client.status(userId);
      set({ status, statusAt: Date.now() });
      const { prompt, recoveryCode } = get();
      // The recovery code stays on screen until the user confirms they saved it.
      if (pendingLevel && prompt && recoveryCode === null && reached(pendingLevel, status)) {
        settle(true);
      }
    };

    const publishRecord = async (created: VaultRecord) => {
      if (remote) await viaRemote(() => remote.save(created));
      await keepRecord(created);
    };

    const rewrap = async (current: VaultCredential, newMasterKey: string, latest: VaultRecord) =>
      stamped(await client.changeMasterKey(userId, current, newMasterKey, latest), [
        'masterKeyChangedAt',
      ]);

    /** Publishes `base` with a new recovery code and keeps that code to show it once. */
    const publishWithNewCode = async (current: VaultCredential, base: VaultRecord) => {
      const renewed = await client.renewRecoveryCode(userId, current, base);
      await publishRecord(stamped(renewed.record, ['recoveryCodeAt']));
      set({ recoveryCode: renewed.recoveryCode, recoveryCodeIsNew: false });
    };

    return {
      userId,
      status: CLOSED_STATUS,
      statusAt: Date.now(),
      sessionMinutes: DEFAULT_SESSION_MINUTES,
      lockWithSystem: true,
      verifyOnCopy: false,
      lastUsed: {},
      prompt: null,
      recoveryCode: null,
      recoveryCodeIsNew: false,
      details: null,
      loadDetails: async () => {
        const loaded = await loadRecord();
        set({ details: loaded && detailsOf(loaded) });
      },
      initialize: () =>
        (initialization ??= (async () => {
          set(await loadPreferences(database, client));
          await refresh();
        })()),
      refresh,
      requestAccess: async (level, subject) => {
        await refresh();
        if (reached(level, get().status)) return true;
        if (pendingLevel) return new Promise<boolean>((resolve) => waiters.push(resolve));
        pendingLevel = level;
        const hasRecord = (await loadRecord()) !== null;
        return new Promise<boolean>((resolve) => {
          waiters.push(resolve);
          set({ prompt: { kind: hasRecord ? 'master' : 'setup', level, subject } });
        });
      },
      cancelPrompt: () => settle(false),
      dismissRecoveryCode: () => {
        set({ recoveryCode: null });
        void refresh();
      },
      createVault: async (masterKey) => {
        if (remote && (await viaRemote(() => remote.fetch()))) {
          throw new VaultError({ kind: 'storage', message: es.vault.alreadyExists });
        }
        const created = await client.create(userId, masterKey);
        try {
          await publishRecord(
            stamped(created.record, ['createdAt', 'masterKeyChangedAt', 'recoveryCodeAt']),
          );
        } catch (error) {
          await client.forgetDevice(userId);
          throw error;
        }
        set({ recoveryCode: created.recoveryCode, recoveryCodeIsNew: true });
        await refresh();
      },
      unlockWithMasterKey: async (masterKey) => {
        const credential: VaultCredential = { type: 'masterKey', value: masterKey };
        try {
          await client.open(userId, credential, await requireRecord());
        } catch (error) {
          const isWrongKey = error instanceof VaultError && error.failure.kind === 'wrongKey';
          if (!isWrongKey || !remote) throw error;
          // The key may have been changed on another computer since the record was cached.
          await client.open(userId, credential, await latestRecord());
        }
        await refresh();
      },
      unlockWithRecoveryCode: async (code, newMasterKey) => {
        const credential: VaultCredential = { type: 'recoveryCode', value: code };
        const rewrapped = await rewrap(credential, newMasterKey, await latestRecord());
        // The code that was just used stops working: a new one replaces it.
        await publishWithNewCode({ type: 'masterKey', value: newMasterKey }, rewrapped);
        await refresh();
      },
      unlockWithBiometric: async () => {
        await client.unlockWithBiometric(userId, es.vault.biometricUnlockReason);
        await refresh();
      },
      changeMasterKey: async (current, newMasterKey, renewCode = false) => {
        const rewrapped = await rewrap(current, newMasterKey, await latestRecord());
        if (renewCode) {
          await publishWithNewCode({ type: 'masterKey', value: newMasterKey }, rewrapped);
        } else {
          await publishRecord(rewrapped);
        }
        await refresh();
      },
      renewRecoveryCode: async (current) => {
        await publishWithNewCode(current, await latestRecord());
        await refresh();
      },
      setBiometric: async (enabled) => {
        if (enabled) await client.enableBiometric(userId, es.vault.biometricEnableReason);
        else await client.disableBiometric(userId);
        await refresh();
      },
      setSessionMinutes: async (minutes) => {
        const sessionMinutes = clampMinutes(minutes);
        await client.setSessionMinutes(sessionMinutes);
        await setUiState(database, SESSION_MINUTES_KEY, sessionMinutes);
        set({ sessionMinutes });
      },
      setLockWithSystem: async (enabled) => {
        await client.setLockWithSystem(enabled);
        await setUiState(database, LOCK_WITH_SYSTEM_KEY, enabled);
        set({ lockWithSystem: enabled });
      },
      setVerifyOnCopy: async (enabled) => {
        await setUiState(database, VERIFY_ON_COPY_KEY, enabled);
        set({ verifyOnCopy: enabled });
      },
      recordUse: async (variableIds) => {
        const now = new Date().toISOString();
        const used = Object.fromEntries(variableIds.map((id) => [id, now]));
        const lastUsed = { ...get().lastUsed, ...used };
        set({ lastUsed });
        await setUiState(database, LAST_USED_KEY, lastUsed);
      },
      lock: async () => {
        await client.lock();
        await refresh();
      },
      resetVault: async () => {
        if (remote) await viaRemote(() => remote.remove());
        await client.forgetDevice(userId);
        await clearProtectedValues(database);
        await database.transaction([
          {
            query: 'DELETE FROM ui_state WHERE key IN (?, ?)',
            values: [RECORD_KEY, LAST_USED_KEY],
          },
        ]);
        record = null;
        set({ details: null, lastUsed: {} });
        await refresh();
      },
      encrypt: (variableId, plaintext) => client.encrypt(userId, variableId, plaintext),
      reveal: (variableId, sealed) => client.reveal(userId, variableId, sealed),
    };
  });
}
