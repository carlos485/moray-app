import { describe, expect, it } from 'vitest';
import { evaluateScript } from './evaluator';
import { runScript } from './runtime';
import { scriptInput } from './test-fixtures';
import type { ScriptInput } from './types';

const run = (code: string, overrides: Partial<ScriptInput> = {}) =>
  runScript(scriptInput({ code, ...overrides }), evaluateScript);

describe('moray.vars and moray.env', () => {
  it('should_read_the_effective_value_and_null_for_unknown_names', async () => {
    const output = await run(`moray.log(moray.vars.get('host'), moray.vars.get('nope'))`, {
      variables: { host: { value: 'a.test', isProtected: false } },
    });

    expect(output.logs).toEqual([{ level: 'log', text: 'a.test null' }]);
  });

  it('should_return_null_and_warn_when_reading_a_protected_variable', async () => {
    const output = await run(`moray.log(moray.vars.get('api_key'))`, {
      variables: { api_key: { value: '', isProtected: true } },
    });

    expect(output.logs).toEqual([
      { level: 'warn', text: 'read of protected api_key' },
      { level: 'log', text: 'null' },
    ]);
  });

  it('should_record_env_changes_and_let_later_reads_see_them', async () => {
    const output = await run(
      `moray.env.set('token', 'abc'); moray.env.set('token', 'def'); moray.log(moray.vars.get('token'))`,
    );

    expect(output.envChanges).toEqual([{ name: 'token', value: 'def' }]);
    expect(output.logs[0].text).toBe('def');
  });

  it('should_fail_with_a_clear_error_when_setting_a_protected_variable', async () => {
    const output = await run(`moray.env.set('api_key', 'x')`, {
      variables: { api_key: { value: '', isProtected: true } },
    });

    expect(output.error).toBe('cannot change protected api_key');
    expect(output.envChanges).toEqual([]);
  });
});

describe('moray.request and moray.response', () => {
  it('should_return_the_edited_request', async () => {
    const output = await run(
      `moray.request.url += '?x=1'; moray.request.headers['X-Id'] = '7'; moray.request.method = 'POST'; moray.request.body = '{}'`,
      { phase: 'pre', response: null },
    );

    expect(output.request).toEqual({
      url: 'https://api.test/users?x=1',
      method: 'POST',
      headers: { Accept: 'application/json', 'X-Id': '7' },
      body: '{}',
    });
  });

  it('should_not_mutate_the_input_request', async () => {
    const input = scriptInput({ code: `moray.request.headers.X = '1'`, phase: 'pre' });

    await runScript(input, evaluateScript);

    expect(input.request.headers).toEqual({ Accept: 'application/json' });
  });

  it('should_expose_the_response_with_a_json_helper', async () => {
    const output = await run(
      `moray.log(moray.response.status, moray.response.json().token, moray.response.headers['content-type'])`,
    );

    expect(output.logs[0].text).toBe('200 abc application/json');
  });

  it('should_leave_response_undefined_in_a_pre_script', async () => {
    const output = await run(`moray.log(typeof moray.response)`, { phase: 'pre', response: null });

    expect(output.logs[0].text).toBe('undefined');
  });

  it('should_explain_when_the_body_is_not_json', async () => {
    const output = await run(`moray.response.json()`, {
      response: { ...scriptInput().response!, text: '<html>' },
    });

    expect(output.error).toBe('not json');
  });
});

describe('moray.test and moray.log', () => {
  it('should_report_tests_in_declaration_order_even_when_they_finish_out_of_order', async () => {
    const output = await run(`
      moray.test('slow', async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
      moray.test('fast', () => {});
    `);

    expect(output.tests.map((test) => test.name)).toEqual(['slow', 'fast']);
  });

  it('should_mark_failures_with_the_assertion_message_and_keep_running_the_rest', async () => {
    const output = await run(`
      moray.test('bad', () => moray.expect(1).toBe(2));
      moray.test('good', () => moray.expect(moray.response.status).toBe(200));
    `);

    expect(output.tests).toEqual([
      { name: 'bad', passed: false, message: '1 should be 2' },
      { name: 'good', passed: true, message: null },
    ]);
    expect(output.error).toBeNull();
  });

  it('should_report_an_exception_inside_a_test_as_a_failure', async () => {
    const output = await run(`moray.test('boom', () => { throw new Error('exploded'); });`);

    expect(output.tests).toEqual([{ name: 'boom', passed: false, message: 'exploded' }]);
  });

  it('should_format_objects_in_logs', async () => {
    const output = await run(`moray.log('a', { b: 1 }, [2], undefined)`);

    expect(output.logs[0].text).toBe('a {"b":1} [2] undefined');
  });
});

describe('failures', () => {
  it('should_report_a_thrown_error_and_log_it', async () => {
    const output = await run(`throw new Error('nope')`);

    expect(output.error).toBe('nope');
    expect(output.logs).toEqual([{ level: 'error', text: 'nope' }]);
  });

  it('should_report_a_syntax_error', async () => {
    const output = await run(`this is not javascript`);

    expect(output.error).not.toBeNull();
  });

  it('should_allow_top_level_await', async () => {
    const output = await run(`const value = await Promise.resolve(5); moray.log(value)`);

    expect(output.logs[0].text).toBe('5');
  });
});
