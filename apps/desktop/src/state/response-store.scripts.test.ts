import { describe, expect, it, vi } from 'vitest';
import type { EnvPlan } from '../core/scripts/env-set';
import { HttpMethod, type Endpoint } from '../core/model';
import { context, variable } from '../core/variables/test-fixtures';
import { scriptMessages } from '../i18n/script-messages';
import { buildEditorContext } from '../features/endpoint-editor/editor-context';
import { inProcessScriptRunner } from '../test/fake-script-runner';
import { createFakeHttpClient, httpResponse } from '../test/fake-http-client';
import { createFakeVault } from '../test/fake-vault';
import { createMigratedDatabase } from '../test/memory-database';
import { createResponseStore, type SendInput } from './response-store';
import { createStores } from './stores';

const ENDPOINT_ID = 'e1';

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

async function setup() {
  const http = createFakeHttpClient();
  const { store: vault } = await createFakeVault();
  const applied: Array<{ collectionId: string; plans: EnvPlan[] }> = [];
  const applyEnvPlans = vi.fn((collectionId: string, plans: EnvPlan[]) => {
    applied.push({ collectionId, plans });
    return Promise.resolve();
  });
  const store = createResponseStore(http, vault, {
    runner: inProcessScriptRunner,
    messages: scriptMessages,
    applyEnvPlans,
  });
  return { http, store, applied, exchange: () => store.getState().exchanges[ENDPOINT_ID] };
}

describe('response store with scripts', () => {
  it('should_send_the_request_a_pre_script_edited_without_touching_the_endpoint', async () => {
    const { http, store } = await setup();
    http.respondWith(httpResponse());
    const original = input({
      preScript: `moray.request.url += '?x=1'; moray.request.headers['X-Run'] = '1'`,
    });

    await store.getState().send(original);

    expect(http.sent[0].request.url).toBe('https://api.com/users?x=1');
    expect(http.sent[0].request.headers).toContainEqual({ name: 'X-Run', value: '1' });
    expect(original.endpoint.url).toBe('https://api.com/users');
  });

  it('should_let_a_pre_script_read_variables_and_set_the_request_from_them', async () => {
    const { http, store } = await setup();
    http.respondWith(httpResponse());

    await store.getState().send(
      input({
        variables: context({ collectionVariables: [variable('host', 'https://api.com')] }),
        preScript: `moray.request.url = moray.vars.get('host') + '/ping'`,
      }),
    );

    expect(http.sent[0].request.url).toBe('https://api.com/ping');
  });

  it('should_not_send_and_explain_when_the_pre_script_fails', async () => {
    const { http, store, exchange } = await setup();

    await store.getState().send(input({ preScript: `throw new Error('no token')` }));

    expect(http.sent).toEqual([]);
    expect(exchange()).toMatchObject({
      status: 'failed',
      failure: { kind: 'script', message: 'no token' },
      script: { failure: { phase: 'pre', message: 'no token' } },
    });
  });

  it('should_refuse_an_invalid_method_set_by_a_pre_script', async () => {
    const { http, store, exchange } = await setup();

    await store.getState().send(input({ preScript: `moray.request.method = 'FETCH'` }));

    expect(http.sent).toEqual([]);
    expect(exchange()).toMatchObject({ status: 'failed', failure: { kind: 'script' } });
  });

  it('should_report_tests_and_logs_of_the_post_script_in_order', async () => {
    const { http, store, exchange } = await setup();
    http.respondWith(httpResponse({ status: 201, bodyText: '{"id":7}' }));

    await store.getState().send(
      input({
        postScript: `
          moray.log('status', moray.response.status);
          moray.test('creates', () => moray.expect(moray.response.status).toBe(201));
          moray.test('has id', () => moray.expect(moray.response.json()).toHaveProperty('id', 7));
          moray.test('fails', () => moray.expect(1).toBe(2));
        `,
      }),
    );

    const current = exchange();
    expect(current?.status === 'done' && current.script.tests).toEqual([
      { name: 'creates', passed: true, message: null },
      { name: 'has id', passed: true, message: null },
      { name: 'fails', passed: false, message: 'Se esperaba que 1 fuera 2' },
    ]);
    expect(current?.status === 'done' && current.script.logs).toEqual([
      { level: 'log', text: 'status 201', phase: 'post' },
    ]);
  });

  it('should_keep_the_response_when_the_post_script_throws', async () => {
    const { http, store, exchange } = await setup();
    http.respondWith(httpResponse());

    await store.getState().send(input({ postScript: `throw new Error('late')` }));

    expect(exchange()).toMatchObject({
      status: 'done',
      script: { failure: { phase: 'post', message: 'late' } },
    });
  });

  it('should_hand_the_post_script_the_response_headers_in_lower_case', async () => {
    const { http, store, exchange } = await setup();
    http.respondWith(
      httpResponse({ headers: [{ name: 'X-Request-Id', value: 'abc' }], bodyText: '' }),
    );

    await store.getState().send(
      input({
        postScript: `moray.test('h', () => moray.expect(moray.response.headers['x-request-id']).toBe('abc'))`,
      }),
    );

    const current = exchange();
    expect(current?.status === 'done' && current.script.tests[0].passed).toBe(true);
  });

  it('should_never_give_scripts_the_value_of_a_protected_variable', async () => {
    const { http, store, exchange } = await setup();
    http.respondWith(httpResponse());

    await store.getState().send(
      input({
        variables: context({
          collectionVariables: [
            variable('api_key', 'leak-me', { isProtected: true, isSecret: true }),
          ],
        }),
        preScript: `moray.log(String(moray.vars.get('api_key')))`,
      }),
    );

    const current = exchange();
    const logs = current?.status === 'done' ? current.script.logs : [];
    expect(JSON.stringify(logs)).not.toContain('leak-me');
    expect(logs.some((log) => log.level === 'warn')).toBe(true);
  });

  it('should_store_env_changes_and_use_them_for_the_rest_of_the_send', async () => {
    const { http, store, applied } = await setup();
    http.respondWith(httpResponse());

    await store.getState().send(
      input({
        endpoint: endpoint({
          headers: [{ key: 'X-Cursor', value: '{{cursor}}', enabled: true }],
        }),
        variables: context({ activeEnvironmentId: 'qa' }),
        preScript: `moray.env.set('cursor', '42')`,
      }),
    );

    expect(applied[0].plans).toMatchObject([
      { kind: 'create-variable', key: 'cursor', value: '42', environmentId: 'qa' },
    ]);
    expect(http.sent[0].request.headers).toContainEqual({ name: 'X-Cursor', value: '42' });
  });

  it('should_run_nothing_when_the_scripts_are_blank', async () => {
    const { http, store, applied } = await setup();
    http.respondWith(httpResponse());

    await store.getState().send(input({ preScript: '   ', postScript: '' }));

    expect(applied).toEqual([]);
    expect(http.sent).toHaveLength(1);
  });
});

describe('login then use the token (SPEC §16, phase 6)', () => {
  it('should_save_a_token_after_login_and_use_it_in_the_next_endpoint', async () => {
    const http = createFakeHttpClient();
    const stores = await createStores(
      await createMigratedDatabase(),
      http,
      null,
      null,
      inProcessScriptRunner,
    );
    const collectionId = await stores.data.getState().createCollection('Pagos');
    const sendNow = async (overrides: Partial<SendInput>) => {
      const content = await stores.data.getState().loadContent(collectionId);
      const { variables } = buildEditorContext({
        collectionId,
        collection: null,
        content,
        customVariables: stores.data.getState().customVariables,
        activeEnvironmentId: null,
      });
      await stores.response.getState().send(input({ variables, ...overrides }));
    };
    http.respondWith(httpResponse({ bodyText: '{"token":"abc123"}' }));

    await sendNow({
      endpoint: endpoint({ method: HttpMethod.Post, url: 'https://api.com/login' }),
      postScript: `moray.env.set('token', moray.response.json().token)`,
    });
    await sendNow({
      endpointId: 'e2',
      endpoint: endpoint({
        headers: [{ key: 'Authorization', value: 'Bearer {{token}}', enabled: true }],
      }),
    });

    expect(http.sent[1].request.headers).toContainEqual({
      name: 'Authorization',
      value: 'Bearer abc123',
    });
    const saved = stores.data.getState().contents[collectionId].variables;
    expect(saved).toMatchObject([{ key: 'token', value: 'abc123', isSecret: true }]);
  });
});
