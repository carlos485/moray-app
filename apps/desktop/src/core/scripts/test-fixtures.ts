import type { ScriptInput, ScriptMessages, ScriptRequest, ScriptResponse } from './types';

export const testMessages: ScriptMessages = {
  protectedRead: 'read of protected {name}',
  protectedWrite: 'cannot change protected {name}',
  invalidJson: 'not json',
  timeout: 'timeout',
  workerFailed: 'worker failed',
  invalidMethod: 'invalid method {method}',
  matchers: {
    toBe: ['{actual} should be {expected}', '{actual} should not be {expected}'],
    toEqual: ['{actual} should equal {expected}', '{actual} should not equal {expected}'],
    toBeTruthy: ['{actual} should be truthy', '{actual} should not be truthy'],
    toBeFalsy: ['{actual} should be falsy', '{actual} should not be falsy'],
    toContain: ['{actual} should contain {expected}', '{actual} should not contain {expected}'],
    toMatch: ['{actual} should match {expected}', '{actual} should not match {expected}'],
    toBeGreaterThan: ['{actual} should be > {expected}', '{actual} should not be > {expected}'],
    toBeLessThan: ['{actual} should be < {expected}', '{actual} should not be < {expected}'],
    toHaveProperty: ['{actual} should have {expected}', '{actual} should not have {expected}'],
  },
};

export const baseRequest: ScriptRequest = {
  url: 'https://api.test/users',
  method: 'GET',
  headers: { Accept: 'application/json' },
  body: null,
};

export const baseResponse: ScriptResponse = {
  status: 200,
  headers: { 'content-type': 'application/json' },
  text: '{"token":"abc","items":[1,2]}',
  timeMs: 12,
  size: 30,
};

export function scriptInput(overrides: Partial<ScriptInput> = {}): ScriptInput {
  return {
    phase: 'post',
    code: '',
    variables: {},
    request: baseRequest,
    response: baseResponse,
    messages: testMessages,
    ...overrides,
  };
}
