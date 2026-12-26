import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';
import { es } from './i18n/es';
import { createStores, type Stores } from './state/stores';
import { createMigratedDatabase } from './test/memory-database';

const COLLECTION_NAME = 'Pagos';

async function renderApp(): Promise<Stores> {
  const stores = await createStores(await createMigratedDatabase());
  render(<App loadStores={() => Promise.resolve(stores)} />);
  return stores;
}

async function createCollectionFromEmptyState() {
  fireEvent.click(
    await screen.findByRole('button', { name: new RegExp(es.home.empty.create.title) }),
  );
  const dialog = await screen.findByRole('dialog', { name: es.newCollection.title });
  fireEvent.change(within(dialog).getByLabelText(es.newCollection.name), {
    target: { value: COLLECTION_NAME },
  });
  fireEvent.click(within(dialog).getByLabelText(es.newCollection.firstEndpoint));
  fireEvent.click(within(dialog).getByRole('button', { name: es.newCollection.submit }));
}

describe('App', () => {
  it('should_show_empty_state_when_there_are_no_collections', async () => {
    await renderApp();

    expect(await screen.findByRole('heading', { name: es.home.empty.title })).toBeInTheDocument();
  });

  it('should_open_tab_and_sidebar_when_collection_is_created', async () => {
    await renderApp();

    await createCollectionFromEmptyState();

    expect(
      await screen.findByRole('tab', { name: COLLECTION_NAME, selected: true }),
    ).toBeInTheDocument();
    expect(screen.getByRole('region', { name: es.sidebar.open })).toBeInTheDocument();
  });

  it('should_list_new_endpoint_as_untitled_draft_when_added', async () => {
    await renderApp();
    await createCollectionFromEmptyState();

    fireEvent.click(await screen.findByRole('button', { name: es.sidebar.newEndpoint }));

    const openSection = await screen.findByRole('region', { name: es.sidebar.open });
    expect(await within(openSection).findByText(es.sidebar.untitled)).toBeInTheDocument();
    expect(within(openSection).getByRole('img', { name: es.sidebar.hasDraft })).toBeInTheDocument();
  });

  it('should_show_error_when_database_cannot_be_opened', async () => {
    render(<App loadStores={() => Promise.reject(new Error('boom'))} />);

    expect(await screen.findByRole('alert')).toHaveTextContent(es.app.loadFailed);
  });
});
