import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../../App';
import { es } from '../../i18n/es';
import { createStores } from '../../state/stores';
import { inProcessScriptRunner } from '../../test/fake-script-runner';
import { createFakeHttpClient } from '../../test/fake-http-client';
import { createMigratedDatabase } from '../../test/memory-database';
import { renderAppWithEndpoint } from '../../test/app-fixtures';

async function renderEmptyApp() {
  const stores = await createStores(
    await createMigratedDatabase(),
    createFakeHttpClient(),
    null,
    null,
    inProcessScriptRunner,
  );
  render(<App loadStores={() => Promise.resolve(stores)} />);
  await screen.findByRole('heading', { name: es.home.empty.title });
  return stores;
}

async function showHome() {
  fireEvent.click(screen.getByRole('button', { name: es.home.goHome }));
  return screen.findByRole('heading', { level: 1, name: new RegExp(es.home.greetingAnonymous) });
}

describe('home screen without collections', () => {
  it('should_offer_to_create_import_or_try_the_example', async () => {
    await renderEmptyApp();

    expect(
      screen.getByRole('button', { name: new RegExp(es.home.empty.create.title) }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: new RegExp(es.home.empty.import.title) }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: new RegExp(es.home.empty.example.title) }),
    ).toBeVisible();
  });

  it('should_create_the_example_collection_and_open_it', async () => {
    const stores = await renderEmptyApp();

    fireEvent.click(screen.getByRole('button', { name: new RegExp(es.home.empty.example.title) }));
    const dialog = await screen.findByRole('dialog', { name: es.exampleCollection.title });
    fireEvent.click(within(dialog).getByRole('button', { name: es.exampleCollection.submit }));

    await waitFor(() => {
      expect(stores.data.getState().collections.map((collection) => collection.name)).toEqual([
        'Moray — Ejemplo',
      ]);
    });
    const [collection] = stores.data.getState().collections;
    expect(stores.workspace.getState().workspace.activeCollectionId).toBe(collection.id);
    const content = await stores.data.getState().loadContent(collection.id);
    expect(content.endpoints).toHaveLength(8);
    expect(content.environments.map((environment) => environment.name)).toEqual([
      'httpbin',
      'postman-echo',
    ]);
  });

  it('should_create_a_collection_with_its_color_environments_and_a_first_endpoint', async () => {
    const stores = await renderEmptyApp();

    fireEvent.click(screen.getByRole('button', { name: new RegExp(es.home.empty.create.title) }));
    const dialog = await screen.findByRole('dialog', { name: es.newCollection.title });
    fireEvent.change(within(dialog).getByLabelText(es.newCollection.name), {
      target: { value: 'Pagos API' },
    });
    fireEvent.click(within(dialog).getByRole('radio', { name: es.newCollection.colors.salvia }));
    fireEvent.change(within(dialog).getByLabelText(es.newCollection.baseUrl('local')), {
      target: { value: 'http://localhost:8080' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: es.newCollection.submit }));

    await waitFor(() => expect(stores.data.getState().collections).toHaveLength(1));
    const [collection] = stores.data.getState().collections;
    expect(collection).toMatchObject({ name: 'Pagos API', color: 'salvia' });
    const content = await stores.data.getState().loadContent(collection.id);
    expect(content.environments).toMatchObject([
      { name: 'local', baseUrl: 'http://localhost:8080' },
    ]);
    await waitFor(() =>
      expect(
        stores.workspace.getState().workspace.collections[collection.id]?.openEndpointIds,
      ).toHaveLength(1),
    );
  });

  it('should_explain_what_is_missing_instead_of_creating_without_a_name', async () => {
    const stores = await renderEmptyApp();

    fireEvent.click(screen.getByRole('button', { name: new RegExp(es.home.empty.create.title) }));
    const dialog = await screen.findByRole('dialog', { name: es.newCollection.title });
    fireEvent.click(within(dialog).getByRole('button', { name: es.newCollection.submit }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      es.newCollection.problems['name-required'],
    );
    expect(stores.data.getState().collections).toEqual([]);
  });
});

describe('home screen with collections', () => {
  it('should_show_the_logo_as_a_way_back_without_closing_the_open_tab', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: es.home.goHome }));
    });

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      es.home.greetingAnonymous,
    );
    expect(stores.workspace.getState().workspace.openCollectionIds).toEqual([collectionId]);
  });

  it('should_list_collections_filter_them_by_search_and_open_one', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    await stores.data.getState().createCollection('Inventario');
    await showHome();

    const grid = screen.getByRole('list');
    expect(within(grid).getAllByRole('button')).toHaveLength(2);

    fireEvent.change(screen.getByLabelText(es.home.searchLabel), { target: { value: 'invent' } });
    expect(within(grid).getAllByRole('button')).toHaveLength(1);

    fireEvent.change(screen.getByLabelText(es.home.searchLabel), { target: { value: 'pagos' } });
    fireEvent.click(within(grid).getByRole('button', { name: /Pagos/ }));

    await waitFor(() =>
      expect(stores.workspace.getState().workspace.activeCollectionId).toBe(collectionId),
    );
  });

  it('should_say_nothing_is_shared_yet_under_the_shared_filter', async () => {
    await renderAppWithEndpoint();
    await showHome();

    fireEvent.click(screen.getByRole('button', { name: es.home.filters.shared }));

    expect(screen.getByText(es.home.noShared)).toBeVisible();
  });

  it('should_show_the_environment_names_on_each_card', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    await stores.data.getState().createEnvironment(collectionId, 'qa');
    await showHome();

    expect(await within(screen.getByRole('list')).findByText('qa')).toBeVisible();
  });
});
