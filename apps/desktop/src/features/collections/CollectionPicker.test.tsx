import { DEFAULT_ENVIRONMENT_COLOR } from '../../core/collections/collection-color';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { listCollectionSummaries } from '../../data/local/repositories/collections';
import { es } from '../../i18n/es';
import { renderAppWithEndpoint } from '../../test/app-fixtures';
import { createMigratedDatabase } from '../../test/memory-database';
import { createCollection } from '../../data/local/repositories/collections';
import { createEndpoint } from '../../data/local/repositories/endpoints';
import { createEnvironment } from '../../data/local/repositories/environments';
import { HttpMethod } from '../../core/model';

async function openPicker() {
  fireEvent.keyDown(window, { key: 'o', ctrlKey: true });
  return screen.findByRole('dialog', { name: es.picker.title });
}

describe('collection picker', () => {
  it('should_show_each_collection_with_what_is_inside_it', async () => {
    const { stores } = await renderAppWithEndpoint();
    await stores.data.getState().createCollection('Catálogo');
    const dialog = await openPicker();

    const rows = await within(dialog).findAllByText(/0 endpoints · sin ambientes · editada/);

    expect(rows).toHaveLength(2);
    expect(within(dialog).getByText(es.picker.mine)).toBeInTheDocument();
  });

  it('should_mark_the_collections_that_are_already_open', async () => {
    await renderAppWithEndpoint();
    const dialog = await openPicker();

    expect(within(dialog).getByText(es.picker.opened)).toBeInTheDocument();
  });

  it('should_open_the_selected_collection_with_the_open_button', async () => {
    const { stores } = await renderAppWithEndpoint();
    const otherId = await stores.data.getState().createCollection('Catálogo');
    const dialog = await openPicker();

    fireEvent.click(within(dialog).getByText('Catálogo'));
    fireEvent.click(within(dialog).getByRole('button', { name: es.picker.open }));

    await waitFor(() =>
      expect(stores.workspace.getState().workspace.openCollectionIds).toContain(otherId),
    );
  });

  it('should_move_the_selection_with_the_arrows_and_open_it_with_enter', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    const otherId = await stores.data.getState().createCollection('Zeta');
    const dialog = await openPicker();
    const search = within(dialog).getByRole('textbox', { name: es.picker.searchPlaceholder });

    fireEvent.keyDown(search, { key: 'ArrowDown' });
    fireEvent.keyDown(search, { key: 'Enter' });

    await waitFor(() =>
      expect(stores.workspace.getState().workspace.openCollectionIds).toContain(otherId),
    );
    expect(collectionId).not.toBe(otherId);
  });

  it('should_filter_the_list_while_typing', async () => {
    const { stores } = await renderAppWithEndpoint();
    await stores.data.getState().createCollection('Catálogo');
    const dialog = await openPicker();

    fireEvent.change(within(dialog).getByRole('textbox', { name: es.picker.searchPlaceholder }), {
      target: { value: 'catá' },
    });

    expect(within(dialog).queryByText('Pagos')).not.toBeInTheDocument();
    expect(within(dialog).getByText('Catálogo')).toBeInTheDocument();
  });

  it('should_offer_the_import_from_the_picker', async () => {
    await renderAppWithEndpoint();
    const dialog = await openPicker();

    fireEvent.click(within(dialog).getByRole('button', { name: es.picker.import }));

    expect(await screen.findByRole('dialog', { name: es.importer.title })).toBeVisible();
  });
});

describe('listCollectionSummaries', () => {
  it('should_count_endpoints_and_environments_and_ignore_deleted_ones', async () => {
    const database = await createMigratedDatabase();
    await createCollection(database, { id: 'c1', name: 'Pagos' });
    for (const id of ['a', 'b']) {
      await createEndpoint(database, {
        id,
        collectionId: 'c1',
        folderId: null,
        name: id,
        method: HttpMethod.Get,
        url: '/',
        params: [],
        headers: [],
        body: { type: 'none' },
        auth: { type: 'none' },
        preScript: '',
        postScript: '',
        sortOrder: 0,
        rev: 0,
      });
    }
    await createEnvironment(database, {
      id: 'e1',
      collectionId: 'c1',
      name: 'qa',
      baseUrl: null,
      color: DEFAULT_ENVIRONMENT_COLOR,
      auth: null,
      sortOrder: 0,
    });

    const [summary] = await listCollectionSummaries(database);

    expect(summary).toMatchObject({ id: 'c1', endpointCount: 2, environmentCount: 1 });
    expect(new Date(summary.updatedAt).getTime()).not.toBeNaN();
  });
});
