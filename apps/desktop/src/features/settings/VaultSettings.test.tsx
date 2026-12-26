import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { es } from '../../i18n/es';
import { openUserMenuItem, renderAppWithEndpoint } from '../../test/app-fixtures';
import {
  createFakeVault,
  createFakeVaultClient,
  createFakeVaultRemote,
  FAKE_VAULT_RECORD,
} from '../../test/fake-vault';

async function openVaultPage() {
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
    enabled: true,
  });
  openUserMenuItem(es.settings.open);
  const settings = await screen.findByRole('dialog', { name: es.settings.title });
  fireEvent.click(within(settings).getByRole('button', { name: es.settings.pages.vault }));
  await within(settings).findByText(es.vault.page.keys);
  return { settings, vault };
}

describe('vault settings page', () => {
  it('should_list_the_protected_variables_and_go_to_one', async () => {
    const { settings } = await openVaultPage();

    expect(await within(settings).findByRole('cell', { name: 'api_key' })).toBeInTheDocument();
    fireEvent.click(within(settings).getByRole('button', { name: es.vault.page.goTo }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: es.settings.title })).toBeNull(),
    );
    expect(
      await screen.findByRole('button', { name: es.variables.moreActions('api_key') }),
    ).toBeInTheDocument();
  });

  it('should_remember_that_copying_asks_for_verification', async () => {
    const { settings, vault } = await openVaultPage();
    const toggle = within(settings).getByRole('switch', { name: es.vault.page.verifyOnCopy });

    fireEvent.click(toggle);

    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'true'));
    expect(vault.getState().verifyOnCopy).toBe(true);
  });

  it('should_reset_only_after_the_word_is_typed', async () => {
    const { settings } = await openVaultPage();
    fireEvent.click(within(settings).getByRole('button', { name: es.vault.page.reset }));
    const reset = await screen.findByRole('dialog', { name: es.vault.reset.title });
    const confirm = within(reset).getByRole('button', { name: es.vault.reset.confirm });
    expect(confirm).toBeDisabled();

    fireEvent.change(within(reset).getByRole('textbox'), {
      target: { value: es.vault.reset.word },
    });
    fireEvent.click(confirm);

    expect(await within(settings).findByText(es.vault.page.none)).toBeInTheDocument();
  });
});
