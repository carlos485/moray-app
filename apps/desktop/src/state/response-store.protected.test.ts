import { describe, expect, it, vi } from 'vitest';
import { HttpMethod, type Endpoint } from '../core/model';
import { context, variable } from '../core/variables/test-fixtures';
import { createFakeHttpClient, httpResponse } from '../test/fake-http-client';
import { createFakeVault } from '../test/fake-vault';
import { createResponseStore, type SendInput } from './response-store';

const ENDPOINT_ID = 'e1';
const SEALED = { ciphertext: 'c2VhbGVk', nonce: 'bm9uY2U=' };

function endpoint(overrides: Partial<Endpoint> = {}): Endpoint {
  return {
    method: HttpMethod.Get,
    url: 'https://api.com/users',
    params: [],
    headers: [],
    body: { type: 'none' },
    auth: { type: 'none' },
    ...overrides,
  };
}

function input(overrides: Partial<SendInput> = {}): SendInput {
  return {
    endpointId: ENDPOINT_ID,
    endpoint: endpoint(),
    variables: context(),
    baseUrl: null,
    environmentAuth: null,
    collectionAuth: null,
    ...overrides,
  };
}

const protectedInput = (): SendInput =>
  input({
    variables: context({
      collectionVariables: [
        variable('api_key', '', { id: 'pv1', isSecret: true, isProtected: true, sealed: SEALED }),
      ],
    }),
    endpoint: endpoint({ headers: [{ key: 'X-Key', value: '{{api_key}}', enabled: true }] }),
  });

async function setup() {
  const http = createFakeHttpClient();
  const { store: vault, client: vaultClient } = await createFakeVault();
  const store = createResponseStore(http, vault);
  return {
    http,
    store,
    vault,
    vaultClient,
    exchange: () => store.getState().exchanges[ENDPOINT_ID],
  };
}

describe('response store with protected variables', () => {
  it('should_send_a_marker_with_the_sealed_value_when_the_vault_is_open_on_this_computer', async () => {
    const { http, store, vaultClient } = await setup();
    vaultClient.state = { ...vaultClient.state, deviceOpen: true };
    http.respondWith(httpResponse());

    await store.getState().send(protectedInput());

    expect(http.sent[0].request.headers).toContainEqual({
      name: 'X-Key',
      value: '⟦protected:pv1⟧',
    });
    expect(http.sent[0].protectedValues).toEqual({
      userId: 'user-1',
      values: [{ variableId: 'pv1', ...SEALED }],
    });
  });

  it('should_never_keep_a_marker_in_what_the_ui_shows_as_sent', async () => {
    const { http, store, vaultClient, exchange } = await setup();
    vaultClient.state = { ...vaultClient.state, deviceOpen: true };
    http.respondWith(httpResponse());

    await store.getState().send(protectedInput());

    const done = exchange();
    expect(done?.status).toBe('done');
    expect(done?.status === 'done' && JSON.stringify(done.sent)).toContain('••••');
    expect(done?.status === 'done' && JSON.stringify(done.sent)).not.toContain('⟦');
  });

  it('should_fail_with_a_clear_notice_when_the_user_gives_up_opening_the_vault', async () => {
    const { http, store, vault, exchange } = await setup();
    http.respondWith(httpResponse());

    const sending = store.getState().send(protectedInput());
    await vi.waitFor(() => expect(vault.getState().prompt).not.toBeNull());
    vault.getState().cancelPrompt();
    await sending;

    expect(exchange()).toMatchObject({ status: 'failed', failure: { kind: 'vaultNotOpen' } });
    expect(http.sent).toEqual([]);
  });

  it('should_not_ask_for_the_vault_when_the_request_has_no_protected_variables', async () => {
    const { http, store, vault } = await setup();
    http.respondWith(httpResponse());

    await store.getState().send(input());

    expect(vault.getState().prompt).toBeNull();
    expect(http.sent[0].protectedValues).toBeUndefined();
  });
});
