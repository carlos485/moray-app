import { EditorView } from '@codemirror/view';
import { act, fireEvent, render, screen } from '@testing-library/react';
import App from '../App';
import { es } from '../i18n/es';
import { createStores, type Stores } from '../state/stores';
import { inProcessScriptRunner } from './fake-script-runner';
import type { VaultStoreApi } from '../state/vault-store';
import { createFakeHttpClient, type FakeHttpClient } from './fake-http-client';
import { createMigratedDatabase } from './memory-database';

export const COLLECTION_NAME = 'Pagos';

export interface RenderedApp {
  stores: Stores;
  http: FakeHttpClient;
  collectionId: string;
  endpointId: string;
}

/** Renders the app with one open collection that has no endpoints at all. */
export async function renderAppWithEmptyCollection(): Promise<Omit<RenderedApp, 'endpointId'>> {
  const http = createFakeHttpClient();
  const stores = await createStores(
    await createMigratedDatabase(),
    http,
    null,
    null,
    inProcessScriptRunner,
  );
  const collectionId = await stores.data.getState().createCollection(COLLECTION_NAME);
  await stores.workspace.getState().openCollection(collectionId);
  render(<App loadStores={() => Promise.resolve(stores)} />);
  await screen.findByRole('heading', { name: es.main.empty.title });
  return { stores, http, collectionId };
}

/**
 * Renders the whole app with one open collection and one open (unsaved) endpoint.
 * Requests go to a fake HTTP client, so no test ever reaches the network.
 */
export async function renderAppWithEndpoint(
  http: FakeHttpClient = createFakeHttpClient(),
  vault: VaultStoreApi | null = null,
): Promise<RenderedApp> {
  const stores = await createStores(
    await createMigratedDatabase(),
    http,
    null,
    vault,
    inProcessScriptRunner,
  );
  const collectionId = await stores.data.getState().createCollection(COLLECTION_NAME);
  await stores.workspace.getState().openCollection(collectionId);
  const endpointId = await stores.data
    .getState()
    .createEndpointDraft(collectionId, null, es.sidebar.untitled);
  await stores.workspace.getState().openEndpoint(collectionId, endpointId);
  render(<App loadStores={() => Promise.resolve(stores)} />);
  await screen.findByRole('textbox', { name: es.editor.url });
  return { stores, http, collectionId, endpointId };
}

/** CodeMirror is not a native input: text goes in through its view, as typing would. */
export function typeIntoCodeInput(label: string, text: string) {
  const view = EditorView.findFromDOM(screen.getByRole('textbox', { name: label }));
  if (!view) throw new Error(`No CodeMirror view found for "${label}"`);
  act(() => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }));
}

/** The user's menu in the top bar holds custom variables, import and settings. */
export function openUserMenuItem(name: string) {
  fireEvent.click(screen.getByRole('button', { name: es.auth.account.menu }));
  fireEvent.click(screen.getByRole('menuitem', { name }));
}
