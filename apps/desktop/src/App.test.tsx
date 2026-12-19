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
  fireEvent.click(await screen.findByRole('button', { name: es.main.createFirst }));
  fireEvent.click(screen.getByRole('button', { name: es.picker.newCollection }));
  fireEvent.change(screen.getByLabelText(es.picker.newCollectionName), {
    target: { value: COLLECTION_NAME },
  });
  fireEvent.click(screen.getByRole('button', { name: es.common.create }));
}

describe('App', () => {
  it('should_show_empty_state_when_there_are_no_collections', async () => {
    await renderApp();

    expect(await screen.findByText(es.main.noCollections)).toBeInTheDocument();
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
