import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import { es } from '../../i18n/es';
import { createStores } from '../../state/stores';
import { createFakeHttpClient } from '../../test/fake-http-client';
import { createMigratedDatabase } from '../../test/memory-database';

describe('AppShell', () => {
  afterEach(() => vi.restoreAllMocks());

  it('should_tell_the_user_when_the_content_of_an_open_collection_cannot_be_loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const stores = await createStores(await createMigratedDatabase(), createFakeHttpClient());
    const collectionId = await stores.data.getState().createCollection('Pagos');
    await stores.workspace.getState().openCollection(collectionId);
    stores.data.setState({ loadContent: () => Promise.reject(new Error('database is locked')) });

    render(<App loadStores={() => Promise.resolve(stores)} />);

    expect(await screen.findByRole('alert')).toHaveTextContent(es.main.contentLoadFailed);
  });
});
