import { describe, expect, it, vi } from 'vitest';
import { HttpMethod, type Auth, type Endpoint } from '../core/model';
import { context, variable } from '../core/variables/test-fixtures';
import { createFakeHttpClient, httpResponse } from '../test/fake-http-client';
import { createFakeVault } from '../test/fake-vault';
import { createResponseStore, type SendInput } from './response-store';

const ENDPOINT_ID = 'e1';
const TOKEN_URL = 'https://auth.com/token';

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

const OAUTH2: Auth = {
  type: 'oauth2',
  tokenUrl: TOKEN_URL,
  clientId: 'id',
  clientSecret: 'secret',
};

const inFlight = (http: ReturnType<typeof createFakeHttpClient>, count: number) =>
  vi.waitFor(() => expect(http.pending).toHaveLength(count));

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

describe('response store', () => {
  it('should_keep_the_response_and_what_was_sent_when_the_request_succeeds', async () => {
    const { http, store, exchange } = await setup();
    http.respondWith(httpResponse({ status: 201 }));

    await store.getState().send(input());

    expect(exchange()).toMatchObject({
      status: 'done',
      response: { status: 201 },
      sent: { method: 'GET', url: 'https://api.com/users' },
    });
  });

  it('should_be_sending_until_the_backend_answers', async () => {
    const { http, store, exchange } = await setup();

    const sending = store.getState().send(input());

    expect(exchange()).toMatchObject({ status: 'sending' });
    await inFlight(http, 1);
    http.pending[0].resolve(httpResponse());
    await sending;
    expect(exchange()).toMatchObject({ status: 'done' });
  });

  it('should_join_base_url_and_path_when_the_url_is_relative', async () => {
    const { http, store, exchange } = await setup();
    http.respondWith(httpResponse());

    await store
      .getState()
      .send(input({ endpoint: endpoint({ url: '/users' }), baseUrl: 'https://qa.api.com/v1' }));

    expect(exchange()).toMatchObject({ sent: { url: 'https://qa.api.com/v1/users' } });
  });

  it('should_not_send_and_warn_when_url_is_relative_without_base_url', async () => {
    const { http, store, exchange } = await setup();

    await store.getState().send(input({ endpoint: endpoint({ url: '/users' }) }));

    expect(http.sent).toEqual([]);
    expect(exchange()).toMatchObject({ status: 'failed', failure: { kind: 'relativeUrl' } });
  });

  it('should_not_send_when_a_variable_is_not_defined', async () => {
    const { http, store, exchange } = await setup();
    http.respondWith(httpResponse());

    await store
      .getState()
      .send(input({ endpoint: endpoint({ url: 'https://api.com/{{ghost}}' }) }));

    expect(http.sent).toEqual([]);
    expect(exchange()).toMatchObject({
      status: 'failed',
      failure: { kind: 'unresolvedVariables', names: ['ghost'] },
    });
  });

  it('should_not_ask_for_a_token_when_a_variable_is_not_defined', async () => {
    const { http, store, exchange } = await setup();
    const auth = {
      type: 'oauth2' as const,
      tokenUrl: 'https://auth.test/token',
      clientId: '{{ghost}}',
      clientSecret: 'x',
    };

    await store.getState().send(input({ endpoint: endpoint({ auth }) }));

    expect(http.sent).toEqual([]);
    expect(exchange()).toMatchObject({ failure: { kind: 'unresolvedVariables' } });
  });

  it.each([
    [{ kind: 'timeout' }],
    [{ kind: 'cancelled' }],
    [{ kind: 'network', cause: 'dns', message: 'dns' }],
  ] as const)('should_keep_the_typed_failure_%j', async (failure) => {
    const { http, store, exchange } = await setup();
    http.respondWith(failure);

    await store.getState().send(input());

    expect(exchange()).toMatchObject({ status: 'failed', failure });
  });

  it('should_cancel_the_request_in_flight_and_end_as_cancelled', async () => {
    const { http, store, exchange } = await setup();
    const sending = store.getState().send(input());
    await inFlight(http, 1);

    await store.getState().cancel(ENDPOINT_ID);
    await sending;

    expect(http.cancelled).toContain(http.sent[0].requestId);
    expect(exchange()).toMatchObject({ status: 'failed', failure: { kind: 'cancelled' } });
  });

  it('should_ignore_cancel_when_nothing_is_in_flight', async () => {
    const { http, store } = await setup();

    await store.getState().cancel(ENDPOINT_ID);

    expect(http.cancelled).toEqual([]);
  });

  it('should_drop_the_late_answer_of_a_replaced_request', async () => {
    const { http, store, exchange } = await setup();
    const first = store.getState().send(input());
    await inFlight(http, 1);
    const second = store
      .getState()
      .send(input({ endpoint: endpoint({ url: 'https://api.com/b' }) }));
    await inFlight(http, 2);

    http.pending[1].resolve(httpResponse({ status: 202 }));
    await second;
    http.pending[0].resolve(httpResponse({ status: 500 }));
    await first;

    expect(exchange()).toMatchObject({ status: 'done', response: { status: 202 } });
  });

  it('should_keep_exchanges_separate_per_endpoint', async () => {
    const { http, store } = await setup();
    http.respondWith(httpResponse());

    await store.getState().send(input({ endpointId: 'a' }));

    expect(Object.keys(store.getState().exchanges)).toEqual(['a']);
  });

  it('should_fetch_an_oauth2_token_and_send_it_as_bearer', async () => {
    const { http, store, exchange } = await setup();
    http.respondWith(httpResponse({ bodyText: '{"access_token":"tok","expires_in":3600}' }));

    await store.getState().send(input({ endpoint: endpoint({ auth: OAUTH2 }) }));

    const [tokenCall, apiCall] = http.sent;
    expect(tokenCall.request.url).toBe(TOKEN_URL);
    expect(apiCall.request.headers).toContainEqual({ name: 'Authorization', value: 'Bearer tok' });
    expect(exchange()).toMatchObject({ status: 'done' });
  });

  it('should_reuse_the_cached_token_on_the_next_send', async () => {
    const { http, store } = await setup();
    http.respondWith(httpResponse({ bodyText: '{"access_token":"tok","expires_in":3600}' }));
    const oauthInput = input({ endpoint: endpoint({ auth: OAUTH2 }) });

    await store.getState().send(oauthInput);
    await store.getState().send(oauthInput);

    const tokenCalls = http.sent.filter(({ request }) => request.url === TOKEN_URL);
    expect(tokenCalls).toHaveLength(1);
  });

  it('should_interpolate_variables_in_the_oauth2_credentials', async () => {
    const { http, store } = await setup();
    http.respondWith(httpResponse({ bodyText: '{"access_token":"tok"}' }));
    const auth: Auth = { ...OAUTH2, clientId: '{{client}}' };

    await store.getState().send(
      input({
        endpoint: endpoint({ auth }),
        variables: context({ collectionVariables: [variable('client', 'abc')] }),
      }),
    );

    const { body } = http.sent[0].request;
    expect(body.type === 'raw' && body.content).toContain('client_id=abc');
  });

  it('should_fail_with_an_oauth2_message_when_the_token_endpoint_rejects', async () => {
    const { http, store, exchange } = await setup();
    http.respondWith(httpResponse({ status: 401, bodyText: '' }));

    await store.getState().send(input({ endpoint: endpoint({ auth: OAUTH2 }) }));

    expect(exchange()).toMatchObject({ status: 'failed', failure: { kind: 'oauth2' } });
  });
});

describe('response store with a superseded send', () => {
  it('should_not_send_the_old_request_when_it_was_replaced_while_fetching_the_token', async () => {
    const { http, store } = await setup();
    const oauthInput = (url: string) => input({ endpoint: endpoint({ url, auth: OAUTH2 }) });
    const first = store.getState().send(oauthInput('https://api.com/old'));
    await inFlight(http, 1);
    const second = store.getState().send(oauthInput('https://api.com/new'));
    await inFlight(http, 2);

    http.pending[0].resolve(httpResponse({ bodyText: '{"access_token":"tok"}' }));
    await first;
    http.pending[1].resolve(httpResponse({ bodyText: '{"access_token":"tok"}' }));
    await inFlight(http, 3);
    http.pending[2].resolve(httpResponse());
    await second;

    const apiCalls = http.sent.filter(({ request }) => request.url.startsWith('https://api.com'));
    expect(apiCalls.map(({ request }) => request.url)).toEqual(['https://api.com/new']);
  });
});
