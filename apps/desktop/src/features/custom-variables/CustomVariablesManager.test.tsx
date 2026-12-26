import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { customVariable } from '../../core/variables/test-fixtures';
import type { CustomTarget } from '../../core/variables/types';
import { es } from '../../i18n/es';
import { COLLECTION_NAME, renderAppWithEndpoint, openUserMenuItem } from '../../test/app-fixtures';

const EVERYWHERE: CustomTarget = { kind: 'all' };

async function openManager() {
  openUserMenuItem(es.customVariables.open);
  return screen.findByRole('dialog', { name: es.customVariables.title });
}

async function openNewVariableDialog() {
  const manager = await openManager();
  await waitFor(() =>
    expect(within(manager).getByRole('button', { name: es.customVariables.add })).toBeEnabled(),
  );
  fireEvent.click(within(manager).getByRole('button', { name: es.customVariables.add }));
  return screen.findByRole('form', { name: es.customVariables.newTitle });
}

function fillKey(dialog: HTMLElement, key: string) {
  fireEvent.change(within(dialog).getByLabelText(es.variables.key), { target: { value: key } });
}

describe('custom variables manager', () => {
  it('should_show_empty_state_when_there_are_no_personal_variables', async () => {
    await renderAppWithEndpoint();

    await openManager();

    expect(await screen.findByText(es.customVariables.empty)).toBeInTheDocument();
  });

  it('should_save_a_personal_variable_when_name_and_target_are_valid', async () => {
    const { stores } = await renderAppWithEndpoint();
    const dialog = await openNewVariableDialog();

    fillKey(dialog, 'token');
    fireEvent.change(within(dialog).getByLabelText(es.variables.value), {
      target: { value: 'abc' },
    });
    fireEvent.click(within(dialog).getByLabelText(es.customVariables.targetAll));
    fireEvent.click(within(dialog).getByRole('button', { name: es.common.save }));

    await waitFor(() =>
      expect(stores.data.getState().customVariables).toMatchObject([
        { key: 'token', value: 'abc', targets: [EVERYWHERE] },
      ]),
    );
  });

  it('should_require_a_target_before_saving', async () => {
    await renderAppWithEndpoint();
    const dialog = await openNewVariableDialog();

    fillKey(dialog, 'token');

    expect(within(dialog).getByRole('alert')).toHaveTextContent(es.customVariables.noTargets);
    expect(within(dialog).getByRole('button', { name: es.common.save })).toBeDisabled();
  });

  it('should_block_saving_when_another_variable_covers_the_same_target', async () => {
    const { stores } = await renderAppWithEndpoint();
    await stores.data.getState().saveCustomVariable(customVariable('token', 'x', [EVERYWHERE]));
    const dialog = await openNewVariableDialog();

    fillKey(dialog, 'token');
    fireEvent.click(within(dialog).getByLabelText(es.customVariables.targetAll));

    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      es.customVariables.conflict('token', es.customVariables.targetAll),
    );
    expect(within(dialog).getByRole('button', { name: es.common.save })).toBeDisabled();
  });

  it('should_list_what_it_overrides_and_ask_for_confirmation_when_it_shadows_variables', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    await stores.data.getState().saveVariable({
      id: 'v1',
      collectionId,
      environmentId: null,
      key: 'host',
      value: 'https://prod',
      isSecret: false,
      isProtected: false,
      enabled: true,
    });
    const dialog = await openNewVariableDialog();

    fillKey(dialog, 'host');
    fireEvent.click(within(dialog).getByLabelText(COLLECTION_NAME));

    expect(within(dialog).getByRole('status')).toHaveTextContent(
      es.customVariables.overridesCollection('host', COLLECTION_NAME),
    );
    expect(within(dialog).getByRole('button', { name: es.variables.saveAnyway })).toBeEnabled();
  });

  it('should_show_a_dimmed_inactive_tag_when_the_target_environment_no_longer_exists', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    await stores.data
      .getState()
      .saveCustomVariable(
        customVariable('token', 'x', [
          { kind: 'environment', collectionId, environmentId: 'deleted' },
        ]),
      );

    await openManager();

    const table = await screen.findByRole('table');
    expect(
      within(table).getByText(new RegExp(`\\(${es.customVariables.inactive}\\)`)),
    ).toBeInTheDocument();
  });

  it('should_mask_secret_values_until_they_are_revealed', async () => {
    const { stores } = await renderAppWithEndpoint();
    await stores.data
      .getState()
      .saveCustomVariable({ ...customVariable('token', 's3cret', [EVERYWHERE]), isSecret: true });
    await openManager();

    expect(await screen.findByText(es.variables.masked)).toBeInTheDocument();
    expect(screen.queryByText('s3cret')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: `${es.variables.reveal}: token` }));

    expect(screen.getByText('s3cret')).toBeInTheDocument();
  });

  it('should_delete_a_personal_variable_after_confirmation', async () => {
    const { stores } = await renderAppWithEndpoint();
    await stores.data.getState().saveCustomVariable(customVariable('token', 'x', [EVERYWHERE]));
    await openManager();

    fireEvent.click(await screen.findByRole('button', { name: es.common.delete }));
    const confirm = await screen.findByRole('dialog', { name: es.customVariables.deleteTitle });
    fireEvent.click(within(confirm).getByRole('button', { name: es.common.delete }));

    await waitFor(() => expect(stores.data.getState().customVariables).toEqual([]));
  });
});
