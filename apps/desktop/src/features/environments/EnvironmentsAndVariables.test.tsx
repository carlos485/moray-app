import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { es } from '../../i18n/es';
import { renderAppWithEndpoint, typeIntoCodeInput } from '../../test/app-fixtures';

const BASE_URL = 'https://qa.api.empresa.com/v1';

async function createEnvironment(name: string, baseUrl?: string) {
  fireEvent.click(screen.getByRole('button', { name: es.sidebar.environments }));
  fireEvent.click(screen.getByRole('button', { name: es.environments.add }));
  fireEvent.change(screen.getByLabelText(es.environments.newName), { target: { value: name } });
  fireEvent.click(screen.getByRole('button', { name: es.common.create }));
  await screen.findByLabelText(es.environments.name);
  if (baseUrl) {
    typeIntoCodeInput(es.environments.baseUrl, baseUrl);
    fireEvent.click(screen.getByRole('button', { name: es.environments.saveChanges }));
    await screen.findByText(es.environments.changesSaved);
  }
  fireEvent.click(screen.getByRole('button', { name: es.common.close }));
}

describe('environment selector', () => {
  it('should_offer_to_create_an_environment_when_the_collection_has_none', async () => {
    await renderAppWithEndpoint();

    fireEvent.click(
      screen.getByRole('button', {
        name: `${es.environments.noEnvironments} · ${es.environments.createFirst}`,
      }),
    );

    expect(await screen.findByRole('dialog', { name: es.environments.panelTitle })).toBeVisible();
  });

  it('should_show_base_url_chip_when_an_environment_with_base_url_is_selected', async () => {
    await renderAppWithEndpoint();
    await createEnvironment('qa', BASE_URL);

    fireEvent.change(await screen.findByLabelText(es.environments.selectorLabel), {
      target: { value: screen.getByRole('option', { name: 'qa' }).getAttribute('value') },
    });

    expect(await screen.findByTitle(es.editor.baseUrl(BASE_URL))).toBeInTheDocument();
  });

  it('should_remember_active_environment_when_it_is_selected', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    await createEnvironment('qa');
    const environmentId = stores.data.getState().contents[collectionId].environments[0].id;

    fireEvent.change(await screen.findByLabelText(es.environments.selectorLabel), {
      target: { value: environmentId },
    });

    await waitFor(() =>
      expect(stores.workspace.getState().workspace.activeEnvironmentIds[collectionId]).toBe(
        environmentId,
      ),
    );
  });

  it('should_fall_back_to_no_environment_when_the_active_one_is_deleted', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    await createEnvironment('qa');
    const environmentId = stores.data.getState().contents[collectionId].environments[0].id;
    await act(() => stores.workspace.getState().setActiveEnvironment(collectionId, environmentId));

    fireEvent.click(screen.getByRole('button', { name: es.sidebar.environments }));
    fireEvent.click(screen.getByRole('button', { name: 'qa' }));
    fireEvent.click(screen.getByRole('button', { name: es.environments.delete }));
    const confirm = await screen.findByRole('dialog', { name: es.environments.deleteTitle });
    fireEvent.click(within(confirm).getByRole('button', { name: es.common.delete }));

    await waitFor(() =>
      expect(stores.workspace.getState().workspace.activeEnvironmentIds).toEqual({}),
    );
  });
});

describe('environments panel', () => {
  it('should_reorder_environments_when_one_is_moved_down', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    await createEnvironment('qa');
    await createEnvironment('prod');

    fireEvent.click(screen.getByRole('button', { name: es.sidebar.environments }));
    fireEvent.click(screen.getByRole('button', { name: `${es.environments.moveDown}: qa` }));

    await waitFor(() =>
      expect(
        stores.data.getState().contents[collectionId].environments.map((item) => item.name),
      ).toEqual(['prod', 'qa']),
    );
  });

  it('should_store_collection_auth_when_it_is_saved_from_the_panel', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    fireEvent.click(screen.getByRole('button', { name: es.sidebar.environments }));

    fireEvent.change(screen.getByLabelText(es.editor.auth.type), { target: { value: 'bearer' } });
    typeIntoCodeInput(es.editor.auth.token, 'abc');
    fireEvent.click(screen.getByRole('button', { name: es.environments.saveChanges }));

    await waitFor(() =>
      expect(
        stores.data.getState().collections.find((item) => item.id === collectionId)?.auth,
      ).toEqual({ type: 'bearer', token: 'abc' }),
    );
  });
});

describe('variables panel', () => {
  async function openNewVariableDialog() {
    fireEvent.click(screen.getByRole('button', { name: es.sidebar.variables }));
    fireEvent.click(screen.getByRole('button', { name: es.variables.add }));
    return screen.findByRole('dialog', { name: es.variables.newTitle });
  }

  it('should_reject_an_invalid_name_when_creating_a_variable', async () => {
    await renderAppWithEndpoint();
    const dialog = await openNewVariableDialog();

    fireEvent.change(within(dialog).getByLabelText(es.variables.key), {
      target: { value: '1host' },
    });

    expect(within(dialog).getByRole('alert')).toHaveTextContent(es.variables.nameInvalid);
    expect(within(dialog).getByRole('button', { name: es.common.save })).toBeDisabled();
  });

  it('should_save_the_variable_when_the_form_is_valid', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    const dialog = await openNewVariableDialog();

    fireEvent.change(within(dialog).getByLabelText(es.variables.key), {
      target: { value: 'host' },
    });
    fireEvent.change(within(dialog).getByLabelText(es.variables.value), {
      target: { value: 'https://qa' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: es.common.save }));

    await waitFor(() =>
      expect(
        stores.data.getState().contents[collectionId].variables.map((item) => item.key),
      ).toEqual(['host']),
    );
  });

  it('should_ask_for_confirmation_when_the_variable_is_overridden_by_an_environment', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    const environmentId = await stores.data.getState().createEnvironment(collectionId, 'qa');
    await stores.data.getState().saveVariable({
      id: 'v1',
      collectionId,
      environmentId,
      key: 'host',
      value: 'x',
      isSecret: false,
      isProtected: false,
      enabled: true,
    });
    const dialog = await openNewVariableDialog();

    fireEvent.change(within(dialog).getByLabelText(es.variables.key), {
      target: { value: 'host' },
    });

    expect(within(dialog).getByRole('status')).toHaveTextContent(
      es.variables.warnings.overriddenByEnvironments(['qa']),
    );
    expect(within(dialog).getByRole('button', { name: es.variables.saveAnyway })).toBeEnabled();
  });

  it('should_mask_secret_values_until_they_are_revealed', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    await stores.data.getState().saveVariable({
      id: 'v1',
      collectionId,
      environmentId: null,
      key: 'token',
      value: 's3cret',
      isSecret: true,
      isProtected: false,
      enabled: true,
    });
    fireEvent.click(screen.getByRole('button', { name: es.sidebar.variables }));

    expect(await screen.findByText(es.variables.masked)).toBeInTheDocument();
    expect(screen.queryByText('s3cret')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: new RegExp(es.variables.reveal) }));

    expect(screen.getByText('s3cret')).toBeInTheDocument();
  });

  it('should_disable_the_protected_option_until_the_vault_exists', async () => {
    await renderAppWithEndpoint();
    const dialog = await openNewVariableDialog();

    expect(within(dialog).getByLabelText(es.variables.protected)).toBeDisabled();
  });
});
