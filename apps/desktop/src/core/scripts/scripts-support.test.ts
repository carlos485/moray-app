import { describe, expect, it } from 'vitest';
import { HttpMethod, type Endpoint } from '../model';
import { context, customVariable, variable } from '../variables/test-fixtures';
import { applyPlansToContext, planEnvChange } from './env-set';
import { applyRequestChanges, toScriptRequest } from './request-changes';
import { snapshotVariables } from './snapshot';

const INVALID_METHOD = 'invalid method {method}';

function endpoint(overrides: Partial<Endpoint> = {}): Endpoint {
  return {
    method: HttpMethod.Post,
    url: '{{host}}/users?page=1',
    params: [{ key: 'page', value: '1', enabled: true }],
    headers: [
      { key: 'Accept', value: 'a/b', enabled: true },
      { key: 'X-Off', value: 'off', enabled: false },
    ],
    body: { type: 'json', content: '{"a":1}' },
    auth: { type: 'none' },
    ...overrides,
  };
}

describe('snapshotVariables', () => {
  it('should_use_the_effective_value_by_precedence', () => {
    const snapshot = snapshotVariables(
      context({
        collectionVariables: [variable('host', 'collection')],
        environmentVariables: [variable('host', 'env')],
        customVariables: [customVariable('mine', 'x', [{ kind: 'all' }])],
      }),
    );

    expect(snapshot).toEqual({
      host: { value: 'env', isProtected: false },
      mine: { value: 'x', isProtected: false },
    });
  });

  it('should_never_copy_the_value_of_a_protected_variable', () => {
    const snapshot = snapshotVariables(
      context({
        collectionVariables: [
          variable('api_key', 'should-not-leak', { isProtected: true, isSecret: true }),
        ],
      }),
    );

    expect(snapshot).toEqual({ api_key: { value: '', isProtected: true } });
  });

  it('should_skip_disabled_variables', () => {
    const snapshot = snapshotVariables(
      context({ collectionVariables: [variable('off', 'x', { enabled: false })] }),
    );

    expect(snapshot).toEqual({});
  });
});

describe('request changes', () => {
  it('should_show_enabled_headers_and_a_json_body_to_the_script', () => {
    expect(toScriptRequest(endpoint())).toEqual({
      url: '{{host}}/users?page=1',
      method: 'POST',
      headers: { Accept: 'a/b' },
      body: '{"a":1}',
    });
  });

  it('should_return_the_same_endpoint_content_when_nothing_changed', () => {
    const original = endpoint();

    const result = applyRequestChanges(original, toScriptRequest(original), INVALID_METHOD);

    expect(result).toEqual(original);
  });

  it('should_apply_url_method_headers_and_body_changes_to_a_copy', () => {
    const original = endpoint();
    const request = {
      url: '{{host}}/v2/users?page=2',
      method: 'put',
      headers: { Accept: 'a/b', 'X-New': '1' },
      body: '{"a":2}',
    };

    const result = applyRequestChanges(original, request, INVALID_METHOD);

    expect(result).toMatchObject({
      method: HttpMethod.Put,
      url: '{{host}}/v2/users?page=2',
      params: [{ key: 'page', value: '2', enabled: true }],
      body: { type: 'json', content: '{"a":2}' },
    });
    expect(result.headers).toEqual([
      { key: 'Accept', value: 'a/b', enabled: true },
      { key: 'X-Off', value: 'off', enabled: false },
      { key: 'X-New', value: '1', enabled: true },
    ]);
    expect(original.url).toBe('{{host}}/users?page=1');
  });

  it('should_drop_a_header_the_script_deleted', () => {
    const request = { ...toScriptRequest(endpoint()), headers: {} };

    expect(applyRequestChanges(endpoint(), request, INVALID_METHOD).headers).toEqual([
      { key: 'X-Off', value: 'off', enabled: false },
    ]);
  });

  it('should_create_a_body_when_the_endpoint_had_none', () => {
    const original = endpoint({ body: { type: 'none' } });
    const request = { ...toScriptRequest(original), body: '{"x":1}' };

    expect(applyRequestChanges(original, request, INVALID_METHOD).body).toEqual({
      type: 'json',
      content: '{"x":1}',
    });
  });

  it('should_leave_a_form_body_alone_when_the_script_does_not_touch_the_body', () => {
    const original = endpoint({ body: { type: 'form', fields: [] } });

    const result = applyRequestChanges(original, toScriptRequest(original), INVALID_METHOD);

    expect(result.body).toEqual({ type: 'form', fields: [] });
  });

  it('should_reject_an_unknown_method_with_a_clear_message', () => {
    const request = { ...toScriptRequest(endpoint()), method: 'FETCH' };

    expect(() => applyRequestChanges(endpoint(), request, INVALID_METHOD)).toThrow(
      'invalid method FETCH',
    );
  });
});

describe('env.set plans', () => {
  const ids = () => 'new-id';

  it('should_update_a_custom_variable_in_place', () => {
    const mine = customVariable('mine', 'x', [{ kind: 'all' }]);

    expect(
      planEnvChange({ name: 'mine', value: 'y' }, context({ customVariables: [mine] }), ids),
    ).toEqual({
      kind: 'update-custom',
      id: mine.id,
      value: 'y',
    });
  });

  it('should_keep_a_secret_value_as_the_users_own_wherever_it_lives', () => {
    const secret = variable('token', 'old', { isSecret: true });

    expect(
      planEnvChange(
        { name: 'token', value: 'new' },
        context({ collectionVariables: [secret] }),
        ids,
      ),
    ).toEqual({ kind: 'update-variable', id: secret.id, value: 'new' });
  });

  it('should_create_a_plain_value_in_the_active_environment_instead_of_changing_the_collection', () => {
    const collectionLevel = variable('host', 'prod');

    const plan = planEnvChange(
      { name: 'host', value: 'qa' },
      context({ collectionVariables: [collectionLevel], activeEnvironmentId: 'qa' }),
      ids,
    );

    expect(plan).toEqual({
      kind: 'create-variable',
      id: 'new-id',
      environmentId: 'qa',
      key: 'host',
      value: 'qa',
      isSecret: false,
    });
  });

  it('should_update_the_variable_when_it_already_lives_in_the_target_scope', () => {
    const inEnv = variable('host', 'qa');

    expect(
      planEnvChange(
        { name: 'host', value: 'qa2' },
        context({ environmentVariables: [inEnv], activeEnvironmentId: 'qa' }),
        ids,
      ),
    ).toEqual({ kind: 'update-variable', id: inEnv.id, value: 'qa2' });
  });

  it('should_create_in_the_collection_when_there_is_no_active_environment', () => {
    const plan = planEnvChange(
      { name: 'cursor', value: '5' },
      context({ activeEnvironmentId: null }),
      ids,
    );

    expect(plan).toMatchObject({ kind: 'create-variable', environmentId: null, isSecret: false });
  });

  it('should_mark_new_variables_secret_when_the_name_looks_like_a_credential', () => {
    const plan = planEnvChange({ name: 'access_token', value: 'x' }, context(), ids);

    expect(plan).toMatchObject({ kind: 'create-variable', isSecret: true });
  });

  it('should_refuse_to_plan_a_change_to_a_protected_variable', () => {
    const protectedOne = variable('api_key', '', { isProtected: true, isSecret: true });

    expect(
      planEnvChange(
        { name: 'api_key', value: 'x' },
        context({ collectionVariables: [protectedOne] }),
        ids,
      ),
    ).toBeNull();
  });

  it('should_make_new_values_visible_to_the_rest_of_the_send', () => {
    const secret = variable('token', 'old', { isSecret: true });
    const base = context({ collectionVariables: [secret], activeEnvironmentId: 'qa' });
    const plans = [
      planEnvChange({ name: 'token', value: 'new' }, base, ids),
      planEnvChange({ name: 'cursor', value: '9' }, base, ids),
    ].filter((plan) => plan !== null);

    const updated = applyPlansToContext(base, plans);

    expect(updated.collectionVariables[0].value).toBe('new');
    expect(updated.environmentVariables.map((entry) => [entry.key, entry.value])).toEqual([
      ['cursor', '9'],
    ]);
  });
});
