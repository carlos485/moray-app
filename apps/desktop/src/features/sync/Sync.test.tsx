import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import { HttpMethod } from '../../core/model';
import type { SqlDatabase } from '../../data/local/database';
import type { EndpointRecord } from '../../data/local/records';
import { createCollection } from '../../data/local/repositories/collections';
import { createEndpoint, saveEndpoint } from '../../data/local/repositories/endpoints';
import { createFolder, renameFolder } from '../../data/local/repositories/folders';
import { createSyncEngine, type SyncEngine } from '../../data/sync/engine';
import { es } from '../../i18n/es';
import { AuthContext } from '../../state/auth-context';
import { createAuthStore } from '../../state/auth-store';
import { createStores } from '../../state/stores';
import { StoresContext } from '../../state/stores-context';
import { UserMenu } from '../layout/UserMenu';
import { createFakeHttpClient } from '../../test/fake-http-client';
import { createFakeNetwork, type FakeNetwork } from '../../test/fake-network';
import { FakeSyncServer } from '../../test/fake-sync-server';
import { createMigratedDatabase } from '../../test/memory-database';

const COLLECTION_ID = '10000000-0000-0000-0000-000000000001';
const ENDPOINT_ID = '40000000-0000-0000-0000-000000000001';
const FOLDER_ID = '20000000-0000-0000-0000-000000000001';

const endpoint = (name: string): EndpointRecord => ({
  id: ENDPOINT_ID,
  collectionId: COLLECTION_ID,
  folderId: null,
  name,
  method: HttpMethod.Get,
  url: '/items',
  params: [],
  headers: [],
  body: { type: 'none' },
  auth: { type: 'inherit' },
  preScript: '',
  postScript: '',
  sortOrder: 0,
  rev: 0,
});

interface Fixture {
  database: SqlDatabase;
  server: FakeSyncServer;
  network: FakeNetwork;
  engine: SyncEngine;
}

async function fixture(): Promise<Fixture> {
  const database = await createMigratedDatabase();
  const server = new FakeSyncServer();
  const network = createFakeNetwork();
  const engine = createSyncEngine({ database, remote: server, network });
  return { database, server, network, engine };
}

async function renderApp({ database, engine }: Fixture) {
  const stores = await createStores(database, createFakeHttpClient(), engine);
  render(<App loadStores={() => Promise.resolve(stores)} />);
  return stores;
}

async function openSyncDialog() {
  fireEvent.click(await screen.findByRole('button', { name: es.sync.open }));
  return screen.findByRole('dialog', { name: es.sync.dialogTitle });
}

describe('sync indicator', () => {
  afterEach(() => vi.restoreAllMocks());

  it('should_show_synced_once_the_first_cycle_finishes', async () => {
    await renderApp(await fixture());

    expect(await screen.findByText(es.sync.indicator.synced)).toBeInTheDocument();
  });

  it('should_show_offline_with_the_number_of_pending_changes', async () => {
    const context = await fixture();
    context.network.set(false);
    await createCollection(context.database, { id: COLLECTION_ID, name: 'Pagos' });

    await renderApp(context);

    expect(await screen.findByText(es.sync.indicator.offline)).toBeInTheDocument();
    expect(screen.getByText('· 1')).toBeInTheDocument();
  });

  it('should_explain_the_state_in_the_details_dialog', async () => {
    const context = await fixture();
    context.network.set(false);
    await createCollection(context.database, { id: COLLECTION_ID, name: 'Pagos' });
    await renderApp(context);

    const dialog = await openSyncDialog();

    expect(within(dialog).getByText(es.sync.pendingCount(1))).toBeInTheDocument();
    expect(within(dialog).getByText(es.sync.offlineHint)).toBeInTheDocument();
  });
});

describe('endpoint conflict', () => {
  async function conflictingFixture() {
    const context = await fixture();
    await createCollection(context.database, { id: COLLECTION_ID, name: 'Pagos' });
    await createEndpoint(context.database, endpoint('List'));
    await context.engine.syncNow();
    context.server.serverEdit('endpoints', ENDPOINT_ID, { name: 'Theirs' });
    await saveEndpoint(context.database, endpoint('Mine'));
    return context;
  }

  async function openConflict() {
    expect(await screen.findByText(es.sync.indicator.conflict)).toBeInTheDocument();
    const dialog = await openSyncDialog();
    fireEvent.click(await within(dialog).findByRole('button', { name: es.sync.resolve }));
    return screen.findByRole('dialog', { name: es.sync.conflict.title });
  }

  it('should_show_both_versions_side_by_side', async () => {
    await renderApp(await conflictingFixture());

    const dialog = await openConflict();

    expect(within(dialog).getByText('Mine')).toBeInTheDocument();
    expect(within(dialog).getByText('Theirs')).toBeInTheDocument();
    expect(within(dialog).getByText(es.sync.fields.name)).toBeInTheDocument();
  });

  it('should_take_the_servers_version_when_the_user_chooses_it', async () => {
    const context = await conflictingFixture();
    await renderApp(context);
    const dialog = await openConflict();

    fireEvent.click(within(dialog).getByRole('button', { name: es.sync.conflict.useServer }));

    await waitFor(() => expect(context.engine.state.getState().conflictCount).toBe(0));
    const rows = await context.database.select<{ name: string }>(
      'SELECT name FROM endpoints WHERE id = ?',
      [ENDPOINT_ID],
    );
    expect(rows[0].name).toBe('Theirs');
  });

  it('should_push_the_local_version_when_the_user_keeps_it', async () => {
    const context = await conflictingFixture();
    await renderApp(context);
    const dialog = await openConflict();

    fireEvent.click(within(dialog).getByRole('button', { name: es.sync.conflict.keepMine }));

    await waitFor(() => expect(context.server.row('endpoints', ENDPOINT_ID)?.name).toBe('Mine'));
  });

  it('should_keep_a_copy_and_take_the_servers_when_asked', async () => {
    const context = await conflictingFixture();
    await renderApp(context);
    const dialog = await openConflict();

    fireEvent.click(within(dialog).getByRole('button', { name: es.sync.conflict.saveCopy }));

    await waitFor(async () => {
      const rows = await context.database.select<{ name: string }>(
        'SELECT name FROM endpoints WHERE deleted_at IS NULL ORDER BY name',
      );
      expect(rows.map((row) => row.name)).toEqual([es.sync.conflict.copyName('Mine'), 'Theirs']);
    });
  });
});

describe('notices', () => {
  it('should_tell_the_user_when_the_server_won_and_let_them_see_their_version', async () => {
    const context = await fixture();
    await createCollection(context.database, { id: COLLECTION_ID, name: 'Pagos' });
    await createFolder(context.database, {
      id: FOLDER_ID,
      collectionId: COLLECTION_ID,
      parentId: null,
      name: 'Billing',
      sortOrder: 0,
    });
    await context.engine.syncNow();
    context.server.serverEdit('folders', FOLDER_ID, { name: 'Theirs' });
    await renameFolder(context.database, FOLDER_ID, 'Mine');
    await renderApp(context);

    const notice = await screen.findByText(
      es.sync.reasons['server-won'](es.sync.kinds.folders, 'Mine'),
    );
    fireEvent.click(within(notice.parentElement as HTMLElement).getByText(es.sync.viewMine));

    const dialog = await screen.findByRole('dialog', { name: es.sync.conflict.title });
    expect(within(dialog).getByText('Mine')).toBeInTheDocument();
    expect(within(dialog).getByText('Theirs')).toBeInTheDocument();
  });

  it('should_dismiss_a_notice', async () => {
    const context = await fixture();
    context.server.serverInsert('collections', {
      id: COLLECTION_ID,
      owner_id: 'owner',
      name: 'Shared',
      description: '',
      color: 'siena',
      auth: { type: 'none' },
      updated_at: '2026-01-01T00:00:00.000Z',
      updated_by: 'owner',
    });
    context.server.grant(COLLECTION_ID, 'viewer');
    await context.engine.syncNow();
    await createFolder(context.database, {
      id: FOLDER_ID,
      collectionId: COLLECTION_ID,
      parentId: null,
      name: 'Not allowed',
      sortOrder: 0,
    });
    await renderApp(context);

    const notice = await screen.findByText(
      es.sync.reasons.forbidden(es.sync.kinds.folders, 'Not allowed'),
    );
    fireEvent.click(within(notice.parentElement as HTMLElement).getByText(es.sync.dismiss));

    await waitFor(() =>
      expect(screen.queryByText(notice.textContent ?? '')).not.toBeInTheDocument(),
    );
  });
});

describe('refresh after sync', () => {
  it('should_show_a_collection_another_device_created', async () => {
    const context = await fixture();
    const stores = await renderApp(context);
    await screen.findByText(es.sync.indicator.synced);

    context.server.serverInsert('collections', {
      id: COLLECTION_ID,
      owner_id: 'owner',
      name: 'From another device',
      description: '',
      color: 'siena',
      auth: { type: 'none' },
      updated_at: '2026-01-01T00:00:00.000Z',
      updated_by: 'owner',
    });
    await context.engine.syncNow();

    await waitFor(() =>
      expect(stores.data.getState().collections.map((row) => row.name)).toEqual([
        'From another device',
      ]),
    );
  });
});

describe('lost access', () => {
  it('should_close_the_tab_of_a_collection_that_is_no_longer_shared', async () => {
    const context = await fixture();
    context.server.serverInsert('collections', {
      id: COLLECTION_ID,
      owner_id: 'owner',
      name: 'Shared',
      description: '',
      color: 'siena',
      auth: { type: 'none' },
      updated_at: '2026-01-01T00:00:00.000Z',
      updated_by: 'owner',
    });
    context.server.grant(COLLECTION_ID, 'viewer');
    await context.engine.syncNow();
    const stores = await renderApp(context);
    await stores.workspace.getState().openCollection(COLLECTION_ID);
    expect(await screen.findByRole('tab', { name: 'Shared' })).toBeInTheDocument();

    context.server.revoke(COLLECTION_ID);
    await context.engine.syncNow();

    await waitFor(() =>
      expect(stores.workspace.getState().workspace.openCollectionIds).toEqual([]),
    );
    expect(screen.queryByRole('tab', { name: 'Shared' })).not.toBeInTheDocument();
  });
});

describe('sign out warning', () => {
  it('should_warn_about_changes_that_have_not_been_synced', async () => {
    const context = await fixture();
    context.network.set(false);
    await createCollection(context.database, { id: COLLECTION_ID, name: 'Pagos' });
    await context.engine.syncNow();
    const stores = await createStores(context.database, createFakeHttpClient(), context.engine);
    const authStore = createAuthStore({
      service: {
        restore: () =>
          Promise.resolve({ mode: 'online', session: { userId: 'u', email: 'a@b.co' } }),
      } as never,
      deepLinks: () => Promise.resolve(() => undefined),
      deleteLocalData: () => Promise.resolve(),
    });
    authStore.setState({ phase: 'online', session: { userId: 'u', email: 'a@b.co' } });

    render(
      <AuthContext.Provider value={authStore}>
        <StoresContext.Provider value={stores}>
          <UserMenu items={[]} />
        </StoresContext.Provider>
      </AuthContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: es.auth.account.menu }));
    fireEvent.click(screen.getByRole('menuitem', { name: es.auth.account.signOut }));

    expect(await screen.findByText(es.auth.account.unsyncedWarning(1))).toBeInTheDocument();
  });
});
