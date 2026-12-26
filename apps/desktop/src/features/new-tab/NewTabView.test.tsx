import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { es } from '../../i18n/es';
import { renderAppWithEndpoint } from '../../test/app-fixtures';

async function openNewTab() {
  fireEvent.keyDown(window, { key: 't', ctrlKey: true });
  return screen.findByRole('main', { name: es.newTab.tabName.list });
}

function search(view: HTMLElement) {
  return within(view).getByRole('textbox', { name: es.newTab.searchLabel });
}

describe('new tab', () => {
  it('should_list_the_collections_and_say_which_are_already_open', async () => {
    const { stores } = await renderAppWithEndpoint();
    await stores.data.getState().createCollection('Catálogo');
    const view = await openNewTab();

    expect(await within(view).findAllByText(/0 endpoints · sin ambientes · editada/)).toHaveLength(
      2,
    );
    expect(within(view).getAllByText(es.newTab.alreadyOpen)).toHaveLength(1);
    expect(screen.getByText(es.newTab.status)).toBeVisible();
  });

  it('should_open_the_selected_collection_with_the_arrows_and_enter', async () => {
    const { stores } = await renderAppWithEndpoint();
    const otherId = await stores.data.getState().createCollection('Zeta');
    const view = await openNewTab();

    fireEvent.keyDown(search(view), { key: 'ArrowDown' });
    fireEvent.keyDown(search(view), { key: 'Enter' });

    await waitFor(() => expect(view).not.toBeInTheDocument());
    expect(stores.workspace.getState().workspace.activeCollectionId).toBe(otherId);
  });

  it('should_filter_the_list_while_typing', async () => {
    const { stores } = await renderAppWithEndpoint();
    await stores.data.getState().createCollection('Catálogo');
    const view = await openNewTab();

    fireEvent.change(search(view), { target: { value: 'catá' } });

    expect(within(view).queryByText('Pagos')).not.toBeInTheDocument();
    expect(within(view).getByText('Catálogo')).toBeInTheDocument();
  });

  it('should_create_a_collection_without_leaving_the_tab', async () => {
    const { stores } = await renderAppWithEndpoint();
    const view = await openNewTab();

    fireEvent.click(within(view).getByRole('button', { name: /Desde cero/ }));
    fireEvent.change(within(view).getByLabelText(es.newCollection.name), {
      target: { value: 'Facturación' },
    });
    fireEvent.click(within(view).getByRole('button', { name: es.newTab.createAndOpen }));

    await waitFor(() => expect(view).not.toBeInTheDocument());
    expect(stores.data.getState().collections.map((collection) => collection.name)).toContain(
      'Facturación',
    );
  });

  it('should_turn_a_curl_command_into_a_new_collection', async () => {
    const { stores } = await renderAppWithEndpoint();
    const view = await openNewTab();

    fireEvent.click(within(view).getByRole('button', { name: /Importar/ }));
    fireEvent.click(within(view).getByRole('tab', { name: es.importer.tabs.curl }));
    expect(
      within(view).queryByRole('tab', { name: es.importer.tabs.postmanEnvironment }),
    ).toBeNull();
    fireEvent.change(within(view).getByLabelText(es.importer.pasteLabel), {
      target: { value: 'curl https://api.test/users' },
    });
    fireEvent.click(within(view).getByRole('button', { name: es.importer.submitAndOpen(1) }));

    await waitFor(() => expect(view).not.toBeInTheDocument());
    expect(stores.data.getState().collections).toHaveLength(2);
  });

  it('should_keep_the_tab_while_another_one_is_in_front_and_close_it_with_escape', async () => {
    await renderAppWithEndpoint();
    const view = await openNewTab();

    fireEvent.click(screen.getByRole('tab', { name: 'Pagos' }));
    expect(view).toHaveClass('hidden');

    fireEvent.click(screen.getByRole('tab', { name: es.newTab.tabName.list }));
    fireEvent.keyDown(window, { key: 'Escape' });

    await waitFor(() => expect(view).not.toBeInTheDocument());
  });
});
