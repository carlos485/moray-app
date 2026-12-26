import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { es } from '../../i18n/es';
import { renderAppWithEndpoint, typeIntoCodeInput } from '../../test/app-fixtures';

async function openSummary() {
  fireEvent.click(screen.getByRole('button', { name: es.sidebar.variables }));
  fireEvent.click(await screen.findByRole('button', { name: es.variables.effectiveValues }));
}

function rowOf(name: string): HTMLElement {
  const cell = screen.getByRole('cell', { name });
  const row = cell.closest('tr');
  if (!row) throw new Error(`No row for "${name}"`);
  return row;
}

describe('variables summary', () => {
  it('should_flag_a_variable_used_by_an_endpoint_but_not_defined', async () => {
    await renderAppWithEndpoint();
    typeIntoCodeInput(es.editor.url, 'https://api.com/{{ghost}}');

    await openSummary();

    expect(within(rowOf('ghost')).getByText(es.variables.summary.status.undefined)).toBeVisible();
  });

  it('should_flag_a_collection_variable_overridden_by_the_active_environment', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    const environmentId = await stores.data.getState().createEnvironment(collectionId, 'qa');
    const base = {
      collectionId,
      key: 'host',
      isSecret: false,
      isProtected: false,
      enabled: true,
    };
    await stores.data
      .getState()
      .saveVariable({ ...base, id: 'v1', environmentId: null, value: 'col' });
    await stores.data.getState().saveVariable({ ...base, id: 'v2', environmentId, value: 'env' });
    await stores.workspace.getState().setActiveEnvironment(collectionId, environmentId);

    await openSummary();

    const row = within(rowOf('host'));
    expect(row.getByText(es.variables.summary.status.shadowed)).toBeVisible();
    expect(row.getByText(`(${es.editor.variable.sources.environment} «qa»)`)).toBeVisible();
  });

  it('should_hide_secret_values_in_every_column', async () => {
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

    await openSummary();

    expect(screen.queryByText(/s3cret/)).not.toBeInTheDocument();
    expect(
      within(rowOf('token')).getAllByText(new RegExp(es.editor.variable.hidden)),
    ).not.toHaveLength(0);
  });

  it('should_say_there_is_nothing_to_show_when_no_variables_exist', async () => {
    await renderAppWithEndpoint();

    await openSummary();

    expect(screen.getByText(es.variables.summary.empty)).toBeVisible();
  });
});
