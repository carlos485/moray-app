import { describe, expect, it } from 'vitest';
import { createCollection } from '../data/local/repositories/collections';
import { createVariable, listVariables } from '../data/local/repositories/variables';
import {
  FAKE_VAULT_RECORD,
  MASTER_KEY,
  RECOVERY_CODE,
  RENEWED_RECOVERY_CODE,
  createFakeVault,
  createFakeVaultClient,
  createFakeVaultRemote,
} from '../test/fake-vault';

const withExistingVault = () =>
  createFakeVault({ remote: createFakeVaultRemote(FAKE_VAULT_RECORD) });

describe('vault store', () => {
  it('should_ask_to_create_the_vault_when_the_account_has_none', async () => {
    const { store } = await createFakeVault();

    void store.getState().requestAccess('session');

    await expect.poll(() => store.getState().prompt).toEqual({ kind: 'setup', level: 'session' });
  });

  it('should_ask_for_the_master_key_when_the_vault_exists_but_is_not_open_here', async () => {
    const { store } = await withExistingVault();

    void store.getState().requestAccess('device');

    await expect.poll(() => store.getState().prompt).toEqual({ kind: 'master', level: 'device' });
  });

  it('should_grant_access_once_the_master_key_opens_the_vault', async () => {
    const { store } = await withExistingVault();
    const access = store.getState().requestAccess('session');
    await expect.poll(() => store.getState().prompt).not.toBeNull();

    await store.getState().unlockWithMasterKey(MASTER_KEY);

    expect(await access).toBe(true);
    expect(store.getState().prompt).toBeNull();
  });

  it('should_reject_a_wrong_master_key_and_keep_asking', async () => {
    const { store } = await withExistingVault();
    void store.getState().requestAccess('session');
    await expect.poll(() => store.getState().prompt).not.toBeNull();

    await expect(store.getState().unlockWithMasterKey('wrong wrong wrong')).rejects.toMatchObject({
      failure: { kind: 'wrongKey' },
    });

    expect(store.getState().prompt).not.toBeNull();
  });

  it('should_answer_false_when_the_user_cancels_the_prompt', async () => {
    const { store } = await createFakeVault();
    const access = store.getState().requestAccess('session');
    await expect.poll(() => store.getState().prompt).not.toBeNull();

    store.getState().cancelPrompt();

    expect(await access).toBe(false);
  });

  it('should_answer_every_waiting_caller_from_one_prompt', async () => {
    const { store } = await withExistingVault();
    const first = store.getState().requestAccess('device');
    const second = store.getState().requestAccess('device');
    await expect.poll(() => store.getState().prompt).not.toBeNull();

    await store.getState().unlockWithMasterKey(MASTER_KEY);

    expect(await Promise.all([first, second])).toEqual([true, true]);
  });

  it('should_show_the_recovery_code_once_and_publish_the_record_when_creating', async () => {
    const { store, remote } = await createFakeVault();
    const access = store.getState().requestAccess('session');
    await expect.poll(() => store.getState().prompt).not.toBeNull();

    await store.getState().createVault('a long enough master key');

    expect(store.getState().recoveryCode).toBe(RECOVERY_CODE);
    expect(remote.record).toMatchObject(FAKE_VAULT_RECORD);
    store.getState().dismissRecoveryCode();
    expect(await access).toBe(true);
    expect(store.getState().recoveryCode).toBeNull();
  });

  it('should_refuse_to_create_a_second_vault_when_the_server_already_has_one', async () => {
    const { store, client } = await withExistingVault();

    await expect(store.getState().createVault('a long enough master key')).rejects.toBeDefined();

    expect(client.state.deviceOpen).toBe(false);
  });

  it('should_publish_the_rewrapped_record_when_recovering_with_the_code', async () => {
    const { store, remote, client } = await withExistingVault();

    await store.getState().unlockWithRecoveryCode(RECOVERY_CODE, 'a brand new passphrase');

    expect(remote.record).toMatchObject(FAKE_VAULT_RECORD);
    expect(client.state.unlocked).toBe(true);
  });

  it('should_wipe_protected_values_and_the_server_record_when_the_vault_is_reset', async () => {
    const { database } = await createFakeVault();
    const { store, remote } = await createFakeVault({
      database,
      remote: createFakeVaultRemote(FAKE_VAULT_RECORD),
      client: createFakeVaultClient({ deviceOpen: true }),
    });
    await createCollection(database, { id: 'c1', name: 'C' });
    await createVariable(database, {
      id: 'v1',
      collectionId: 'c1',
      environmentId: null,
      key: 'api_key',
      value: '',
      isSecret: true,
      isProtected: true,
      sealed: { ciphertext: 'Y2lwaGVy', nonce: 'bm9uY2U=' },
      enabled: true,
    });

    await store.getState().resetVault();

    expect(remote.record).toBeNull();
    expect((await listVariables(database, 'c1'))[0]).toMatchObject({
      key: 'api_key',
      isProtected: true,
      sealed: null,
    });
  });

  it('should_keep_the_session_length_between_one_and_thirty_minutes', async () => {
    const { store } = await createFakeVault();

    await store.getState().setSessionMinutes(999);
    expect(store.getState().sessionMinutes).toBe(30);

    await store.getState().setSessionMinutes(0);
    expect(store.getState().sessionMinutes).toBe(1);
  });
});

describe('vault store recovery code', () => {
  it('should_replace_the_code_and_show_it_after_recovering_with_the_old_one', async () => {
    const { store, remote } = await withExistingVault();

    await store.getState().unlockWithRecoveryCode(RECOVERY_CODE, 'a brand new passphrase');

    expect(store.getState().recoveryCode).toBe(RENEWED_RECOVERY_CODE);
    expect(store.getState().recoveryCodeIsNew).toBe(false);
    expect(remote.record?.kdf.recoveryCodeAt).toBeDefined();
  });

  it('should_keep_the_code_when_only_the_master_key_changes', async () => {
    const { store, remote } = await withExistingVault();

    await store
      .getState()
      .changeMasterKey({ type: 'masterKey', value: MASTER_KEY }, 'a brand new passphrase');

    expect(store.getState().recoveryCode).toBeNull();
    expect(remote.record?.kdf.masterKeyChangedAt).toBeDefined();
  });

  it('should_refuse_to_change_a_vault_that_was_reset_elsewhere', async () => {
    const { store, remote } = await withExistingVault();
    await store.getState().loadDetails();
    remote.record = null;

    await expect(
      store.getState().renewRecoveryCode({ type: 'masterKey', value: MASTER_KEY }),
    ).rejects.toMatchObject({ failure: { kind: 'noVaultRecord' } });
  });
});

describe('vault store lock with system', () => {
  it('should_remember_the_choice_and_apply_it_on_the_next_launch', async () => {
    const { store, database } = await createFakeVault();

    await store.getState().setLockWithSystem(false);
    const next = await createFakeVault({ database });
    await next.store.getState().initialize();

    expect(next.client.lockWithSystem).toBe(false);
    expect(next.store.getState().lockWithSystem).toBe(false);
  });
});
