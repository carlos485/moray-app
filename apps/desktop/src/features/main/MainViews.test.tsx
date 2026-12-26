import { act, fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { es } from '../../i18n/es';
import { renderAppWithEmptyCollection } from '../../test/app-fixtures';

describe('empty collection', () => {
  it('should_explain_the_first_step_and_hide_the_endpoint_search', async () => {
    await renderAppWithEmptyCollection();

    expect(screen.getByText(es.sidebar.treeEmpty)).toBeVisible();
    expect(screen.getByText(es.sidebar.openEmptyCollection)).toBeVisible();
    expect(screen.queryByRole('textbox', { name: es.sidebar.searchLabel })).not.toBeInTheDocument();
  });

  it('should_open_a_new_endpoint_from_the_main_button', async () => {
    const { stores, collectionId } = await renderAppWithEmptyCollection();

    fireEvent.click(screen.getByRole('button', { name: es.main.empty.newEndpoint }));

    expect(await screen.findByRole('textbox', { name: es.editor.url })).toBeVisible();
    expect(stores.data.getState().contents[collectionId].drafts).toHaveLength(1);
  });

  it('should_open_the_import_dialog_on_the_curl_tab_from_paste_a_curl', async () => {
    await renderAppWithEmptyCollection();

    fireEvent.click(screen.getByRole('button', { name: es.main.empty.pasteCurl }));

    const dialog = await screen.findByRole('dialog', { name: es.importer.title });
    expect(within(dialog).getByRole('tab', { name: es.importer.tabs.curl })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('should_mention_the_active_environment_when_it_has_a_base_url', async () => {
    const { stores, collectionId } = await renderAppWithEmptyCollection();
    const environmentId = await stores.data.getState().createEnvironment(collectionId, 'qa');
    const environment = stores.data.getState().contents[collectionId].environments[0];
    await act(async () => {
      await stores.data
        .getState()
        .saveEnvironment({ ...environment, baseUrl: 'https://qa.api.com' });
      await stores.workspace.getState().setActiveEnvironment(collectionId, environmentId);
    });

    expect(await screen.findByText('qa', { selector: 'b' })).toBeVisible();
  });
});

describe('collection without a selected endpoint', () => {
  async function renderWithSavedEndpoints() {
    const rendered = await renderAppWithEmptyCollection();
    const { stores, collectionId } = rendered;
    const endpointIds: string[] = [];
    for (const name of ['Crear pago', 'Listar pagos']) {
      const id = await stores.data.getState().createEndpointDraft(collectionId, null, name);
      await stores.data.getState().saveDrafts(collectionId, [id]);
      endpointIds.push(id);
    }
    await act(() => stores.data.getState().loadContent(collectionId));
    return { ...rendered, endpointIds };
  }

  it('should_invite_to_choose_an_endpoint_and_list_the_usual_actions', async () => {
    await renderWithSavedEndpoints();

    expect(await screen.findByRole('heading', { name: es.main.noSelection.title })).toBeVisible();
    const actions = screen.getByRole('heading', { name: es.main.noSelection.actions });
    expect(
      within(actions.parentElement as HTMLElement).getByRole('button', {
        name: new RegExp(es.main.noSelection.newFolder),
      }),
    ).toBeVisible();
  });

  it('should_list_the_most_recent_endpoint_first_and_open_it_on_click', async () => {
    const { stores, collectionId, endpointIds } = await renderWithSavedEndpoints();
    await act(async () => {
      await stores.workspace.getState().openEndpoint(collectionId, endpointIds[0]);
      await stores.workspace.getState().openEndpoint(collectionId, endpointIds[1]);
      await stores.workspace.getState().closeEndpoint(collectionId, endpointIds[0]);
      await stores.workspace.getState().closeEndpoint(collectionId, endpointIds[1]);
    });

    const recent = await screen.findByRole('heading', { name: es.main.noSelection.recent });
    const rows = within(recent.parentElement as HTMLElement).getAllByRole('button');

    expect(rows[0]).toHaveTextContent('Listar pagos');
    fireEvent.click(rows[1]);
    expect(await screen.findByRole('textbox', { name: es.editor.url })).toBeVisible();
  });
});
