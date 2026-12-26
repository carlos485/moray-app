import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { es } from '../../i18n/es';
import { renderAppWithEndpoint } from '../../test/app-fixtures';
import {
  FAKE_VAULT_RECORD,
  MASTER_KEY,
  createFakeVault,
  createFakeVaultClient,
  createFakeVaultRemote,
} from '../../test/fake-vault';

const SECRET = 'topsecret';

async function openNewVariableDialog() {
  fireEvent.click(screen.getByRole('button', { name: es.sidebar.variables }));
  fireEvent.click(screen.getByRole('button', { name: es.variables.add }));
  return screen.findByRole('dialog', { name: es.variables.newTitle });
}

function typeInto(dialog: HTMLElement, label: string, text: string) {
  fireEvent.change(within(dialog).getByLabelText(label), { target: { value: text } });
}

describe('protected variables', () => {
  it('should_create_the_vault_and_store_only_the_sealed_value_when_protecting_a_variable', async () => {
    const { store: vault } = await createFakeVault();
    const { stores, collectionId } = await renderAppWithEndpoint(undefined, vault);
    const dialog = await openNewVariableDialog();

    typeInto(dialog, es.variables.key, 'api_key');
    typeInto(dialog, es.variables.value, SECRET);
    fireEvent.click(within(dialog).getByLabelText(es.variables.protected));
    fireEvent.click(within(dialog).getByRole('button', { name: es.variables.create }));

    const setup = await screen.findByRole('dialog', { name: es.vault.wizard.title });
    expect(within(setup).getByText(es.vault.wizard.step(1))).toBeInTheDocument();
    typeInto(setup, es.vault.setup.masterKey, MASTER_KEY);
    typeInto(setup, es.vault.setup.confirm, MASTER_KEY);
    fireEvent.click(within(setup).getByRole('button', { name: es.vault.wizard.continue }));
    await screen.findByText(es.vault.wizard.step(2));
    const recovery = screen.getByRole('dialog', { name: es.vault.wizard.title });
    const finish = within(recovery).getByRole('button', { name: es.vault.wizard.finish });
    expect(finish).toBeDisabled();
    fireEvent.click(within(recovery).getByLabelText(es.vault.recoveryCode.confirm));
    fireEvent.click(finish);

    await waitFor(() => {
      const saved = stores.data.getState().contents[collectionId].variables;
      expect(saved).toHaveLength(1);
    });
    const [saved] = stores.data.getState().contents[collectionId].variables;
    expect(saved).toMatchObject({ key: 'api_key', value: '', isSecret: true, isProtected: true });
    expect(saved.sealed).not.toBeNull();
    expect(JSON.stringify(saved)).not.toContain(SECRET);
  });

  it('should_show_a_lock_instead_of_the_value_when_listing_a_protected_variable', async () => {
    const client = createFakeVaultClient({ deviceOpen: true });
    const { store: vault } = await createFakeVault({
      client,
      remote: createFakeVaultRemote(FAKE_VAULT_RECORD),
    });
    const { stores, collectionId } = await renderAppWithEndpoint(undefined, vault);
    await stores.data.getState().saveVariable({
      id: 'pv1',
      collectionId,
      environmentId: null,
      key: 'api_key',
      value: '',
      isSecret: true,
      isProtected: true,
      sealed: { nonce: 'n', ciphertext: 'c' },
      enabled: true,
    });
    await vault.getState().refresh();

    fireEvent.click(screen.getByRole('button', { name: es.sidebar.variables }));

    expect(await screen.findByText(es.variables.lockedBanner(1))).toBeInTheDocument();
    expect(screen.queryByDisplayValue(SECRET)).toBeNull();
    expect(screen.queryByRole('button', { name: new RegExp(es.variables.reveal) })).toBeNull();
  });

  it('should_show_the_value_in_the_table_only_while_the_vault_is_unlocked', async () => {
    const client = createFakeVaultClient({ deviceOpen: true, unlocked: true, secondsLeft: 300 });
    const { store: vault } = await createFakeVault({
      client,
      remote: createFakeVaultRemote(FAKE_VAULT_RECORD),
    });
    const { stores, collectionId } = await renderAppWithEndpoint(undefined, vault);
    await stores.data.getState().saveVariable({
      id: 'pv1',
      collectionId,
      environmentId: null,
      key: 'api_key',
      value: '',
      isSecret: true,
      isProtected: true,
      sealed: await client.encrypt('user-1', 'pv1', SECRET),
      enabled: true,
    });
    await vault.getState().refresh();

    fireEvent.click(screen.getByRole('button', { name: es.sidebar.variables }));

    expect(await screen.findByDisplayValue(SECRET)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: es.variables.lockNow }));
    await waitFor(() => expect(screen.queryByDisplayValue(SECRET)).toBeNull());
  });

  it('should_reveal_the_value_in_the_editor_only_after_the_master_key_is_entered', async () => {
    const client = createFakeVaultClient();
    const { store: vault } = await createFakeVault({
      client,
      remote: createFakeVaultRemote(FAKE_VAULT_RECORD),
    });
    const { stores, collectionId } = await renderAppWithEndpoint(undefined, vault);
    client.state = { ...client.state, deviceOpen: true, unlocked: true };
    const sealed = await client.encrypt('user-1', 'pv1', SECRET);
    client.state = { ...client.state, deviceOpen: false, unlocked: false };
    await stores.data.getState().saveVariable({
      id: 'pv1',
      collectionId,
      environmentId: null,
      key: 'api_key',
      value: '',
      isSecret: true,
      isProtected: true,
      sealed,
      enabled: true,
    });
    fireEvent.click(screen.getByRole('button', { name: es.sidebar.variables }));
    expect(await screen.findByText(new RegExp(es.vault.lockedOnThisComputer))).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: es.variables.moreActions('api_key') }));
    fireEvent.click(screen.getByRole('menuitem', { name: es.variables.edit }));
    const editor = await screen.findByRole('dialog', { name: es.variables.editTitle });
    expect(within(editor).queryByDisplayValue(SECRET)).toBeNull();
    fireEvent.click(within(editor).getByRole('button', { name: es.vault.unlockValue }));
    const unlock = await screen.findByRole('dialog', { name: es.vault.unlock.openTitle });
    typeInto(unlock, es.vault.unlock.masterKey, MASTER_KEY);
    fireEvent.click(within(unlock).getByRole('button', { name: es.vault.newDevice.submit }));

    expect(await within(editor).findByDisplayValue(SECRET)).toBeInTheDocument();
  });
});

describe('unlocking with Windows Hello', () => {
  it('should_ask_for_it_once_as_soon_as_the_dialog_opens', async () => {
    const client = createFakeVaultClient({ deviceOpen: true, biometricEnabled: true });
    const unlock = vi.spyOn(client, 'unlockWithBiometric');
    const { store: vault } = await createFakeVault({
      client,
      remote: createFakeVaultRemote(FAKE_VAULT_RECORD),
    });
    await renderAppWithEndpoint(undefined, vault);
    await vault.getState().refresh();

    act(() => void vault.getState().requestAccess('session'));

    await waitFor(() => expect(unlock).toHaveBeenCalledTimes(1));
  });
});
