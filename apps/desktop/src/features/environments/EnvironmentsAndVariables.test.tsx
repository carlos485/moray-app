import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { es } from '../../i18n/es';
import { renderAppWithEndpoint, typeIntoCodeInput } from '../../test/app-fixtures';

const BASE_URL = 'https://qa.api.empresa.com/v1';

function openPanel() {
  fireEvent.click(screen.getByRole('button', { name: es.sidebar.environments }));
  return screen.getByRole('dialog', { name: es.environments.windowTitle('Pagos') });
}

function save(panel: HTMLElement) {
  fireEvent.click(within(panel).getByRole('button', { name: es.common.save }));
  return waitFor(() => expect(panel).not.toBeInTheDocument());
}

async function createEnvironment(name: string, baseUrl?: string) {
  const panel = openPanel();
  fireEvent.click(within(panel).getByRole('button', { name: es.environments.add }));
  const form = await screen.findByRole('dialog', { name: es.environments.form.title });
  fireEvent.change(within(form).getByLabelText(es.environments.name), { target: { value: name } });
  if (baseUrl) {
    fireEvent.change(within(form).getByLabelText(es.environments.form.baseUrlOptional), {
      target: { value: baseUrl },
    });
  }
  fireEvent.click(within(form).getByRole('button', { name: es.environments.form.submit }));
  await waitFor(() => expect(form).not.toBeInTheDocument());
  fireEvent.click(within(panel).getByRole('button', { name: es.common.cancel }));
}

function openSelector() {
  fireEvent.click(screen.getByRole('button', { name: es.environments.selectorLabel }));
}

describe('environment selector', () => {
  it('should_offer_to_create_an_environment_when_the_collection_has_none', async () => {
    await renderAppWithEndpoint();

    openSelector();
    fireEvent.click(screen.getByRole('button', { name: es.environments.newItem }));

    expect(await screen.findByRole('dialog', { name: es.environments.form.title })).toBeVisible();
  });

  it('should_open_the_manager_from_the_selector', async () => {
    await renderAppWithEndpoint();

    openSelector();
    fireEvent.click(screen.getByRole('button', { name: new RegExp(es.environments.manage) }));

    expect(
      await screen.findByRole('dialog', { name: es.environments.windowTitle('Pagos') }),
    ).toBeVisible();
  });

  it('should_show_base_url_chip_when_an_environment_with_base_url_is_selected', async () => {
    await renderAppWithEndpoint();
    await createEnvironment('qa', BASE_URL);

    openSelector();
    fireEvent.click(screen.getByRole('option', { name: /^qa/ }));

    expect(await screen.findByTitle(es.editor.baseUrl(BASE_URL))).toBeInTheDocument();
  });

  it('should_remember_active_environment_when_it_is_selected', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    await createEnvironment('qa');
    const environmentId = stores.data.getState().contents[collectionId].environments[0].id;

    openSelector();
    fireEvent.click(screen.getByRole('option', { name: /^qa/ }));

    await waitFor(() =>
      expect(stores.workspace.getState().workspace.activeEnvironmentIds[collectionId]).toBe(
        environmentId,
      ),
    );
  });

  it('should_create_and_activate_the_first_environment_from_the_dialog', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();

    openSelector();
    fireEvent.click(screen.getByRole('button', { name: es.environments.newItem }));
    const dialog = await screen.findByRole('dialog', { name: es.environments.form.title });
    fireEvent.change(within(dialog).getByLabelText(es.environments.form.baseUrlOptional), {
      target: { value: BASE_URL },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: es.environments.form.submit }));

    await waitFor(() => {
      const [created] = stores.data.getState().contents[collectionId].environments;
      expect(created).toMatchObject({ name: 'qa', baseUrl: BASE_URL });
      expect(stores.workspace.getState().workspace.activeEnvironmentIds[collectionId]).toBe(
        created.id,
      );
    });
  });

  it('should_refuse_an_environment_name_that_already_exists', async () => {
    await renderAppWithEndpoint();
    await createEnvironment('qa');

    openSelector();
    fireEvent.click(screen.getByRole('button', { name: es.environments.newItem }));
    const dialog = await screen.findByRole('dialog', { name: es.environments.form.title });
    fireEvent.change(within(dialog).getByLabelText(es.environments.name), {
      target: { value: 'QA' },
    });

    expect(within(dialog).getByRole('alert')).toHaveTextContent(es.environments.form.nameTaken);
    expect(
      within(dialog).getByRole('button', { name: es.environments.form.submit }),
    ).toBeDisabled();
  });

  it('should_hide_the_no_environments_hint_for_good_when_it_is_dismissed', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    expect(screen.getByText(es.environments.hint.text)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: es.environments.hint.dismiss }));

    expect(screen.queryByText(es.environments.hint.text)).not.toBeInTheDocument();
    await waitFor(() =>
      expect(stores.workspace.getState().workspace.dismissedEnvironmentHints).toEqual([
        collectionId,
      ]),
    );
  });

  it('should_fall_back_to_no_environment_when_the_active_one_is_deleted', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    await createEnvironment('qa');
    const environmentId = stores.data.getState().contents[collectionId].environments[0].id;
    await act(() => stores.workspace.getState().setActiveEnvironment(collectionId, environmentId));

    const panel = openPanel();
    fireEvent.click(within(panel).getByRole('button', { name: es.environments.delete }));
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

    const panel = openPanel();
    fireEvent.click(within(panel).getByRole('button', { name: 'qa' }));
    fireEvent.click(within(panel).getByRole('button', { name: `${es.environments.moveDown}: qa` }));

    await waitFor(() =>
      expect(
        stores.data.getState().contents[collectionId].environments.map((item) => item.name),
      ).toEqual(['prod', 'qa']),
    );
  });

  it('should_store_collection_auth_when_it_is_saved_from_the_panel', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    const panel = openPanel();

    fireEvent.change(within(panel).getByLabelText(es.editor.auth.type), {
      target: { value: 'bearer' },
    });
    typeIntoCodeInput(es.editor.auth.token, 'abc');
    await save(panel);

    expect(
      stores.data.getState().collections.find((item) => item.id === collectionId)?.auth,
    ).toEqual({ type: 'bearer', token: 'abc' });
  });

  it('should_keep_what_was_typed_in_each_environment_until_saving', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    await stores.data.getState().createEnvironment(collectionId, 'qa');
    await stores.data.getState().createEnvironment(collectionId, 'prod');
    const panel = openPanel();

    typeIntoCodeInput(es.environments.form.baseUrlOptional, BASE_URL);
    fireEvent.click(within(panel).getByRole('button', { name: 'prod' }));
    fireEvent.change(within(panel).getByLabelText(es.environments.name), {
      target: { value: 'live' },
    });
    await save(panel);

    expect(stores.data.getState().contents[collectionId].environments).toMatchObject([
      { name: 'qa', baseUrl: BASE_URL },
      { name: 'live', baseUrl: null },
    ]);
  });

  it('should_discard_the_changes_on_cancel_and_refuse_a_repeated_name', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    await stores.data.getState().createEnvironment(collectionId, 'qa');
    await stores.data.getState().createEnvironment(collectionId, 'prod');
    const panel = openPanel();

    fireEvent.change(within(panel).getByLabelText(es.environments.name), {
      target: { value: 'PROD' },
    });
    expect(within(panel).getByRole('button', { name: es.common.save })).toBeDisabled();
    fireEvent.click(within(panel).getByRole('button', { name: es.common.cancel }));

    expect(stores.data.getState().contents[collectionId].environments[0].name).toBe('qa');
  });

  it('should_warn_about_the_variables_that_replace_collection_ones', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    const environmentId = await stores.data.getState().createEnvironment(collectionId, 'qa');
    for (const [id, level] of [
      ['v1', null],
      ['v2', environmentId],
    ] as const) {
      await stores.data.getState().saveVariable({
        id,
        collectionId,
        environmentId: level,
        key: 'token',
        value: 'x',
        isSecret: false,
        isProtected: false,
        enabled: true,
      });
    }

    const panel = openPanel();

    expect(within(panel).getByRole('status')).toHaveTextContent(
      'La variable token sobrescribe la de la colección cuando qa está activo.',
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
    expect(within(dialog).getByRole('button', { name: es.variables.create })).toBeDisabled();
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
    fireEvent.click(within(dialog).getByRole('button', { name: es.variables.create }));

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
    expect(within(dialog).getByRole('button', { name: es.variables.create })).toBeEnabled();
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
});
