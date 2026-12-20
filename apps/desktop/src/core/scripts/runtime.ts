import { createExpect, type Expectation } from './expect';
import { formatLogArgument } from './format';
import type {
  EnvChange,
  ScriptInput,
  ScriptLog,
  ScriptLogLevel,
  ScriptOutput,
  ScriptRequest,
  ScriptResponse,
  ScriptTestResult,
  VariableSnapshot,
} from './types';

export interface MorayResponse extends Omit<ScriptResponse, 'text'> {
  text: string;
  json: () => unknown;
}

/** The `moray.*` object a script receives (SPEC §8.2). */
export interface MorayApi {
  vars: { get: (name: string) => string | null };
  env: { set: (name: string, value: unknown) => void };
  request: ScriptRequest;
  response: MorayResponse | undefined;
  test: (name: string, body: () => unknown) => void;
  expect: (actual: unknown) => Expectation;
  log: (...values: unknown[]) => void;
}

/** Runs the script text with `moray` in scope. Swappable so the runtime is testable without a worker. */
export type Evaluator = (code: string, moray: MorayApi) => Promise<void>;

interface RegisteredTest {
  name: string;
  body: () => unknown;
}

function fillName(template: string, name: string): string {
  return template.replace('{name}', name);
}

function copyRequest(request: ScriptRequest): ScriptRequest {
  return { ...request, headers: { ...request.headers } };
}

function toMorayResponse(input: ScriptInput): MorayResponse | undefined {
  const { response, messages } = input;
  if (!response) return undefined;
  return {
    ...response,
    json: () => {
      try {
        return JSON.parse(response.text) as unknown;
      } catch {
        throw new Error(messages.invalidJson);
      }
    },
  };
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

interface Session {
  api: MorayApi;
  request: ScriptRequest;
  logs: ScriptLog[];
  envChanges: EnvChange[];
  tests: RegisteredTest[];
}

function createSession(input: ScriptInput): Session {
  const { messages } = input;
  const variables: VariableSnapshot = { ...input.variables };
  const request = copyRequest(input.request);
  const logs: ScriptLog[] = [];
  const envChanges: EnvChange[] = [];
  const tests: RegisteredTest[] = [];
  const write = (level: ScriptLogLevel, text: string) => logs.push({ level, text });

  const api: MorayApi = {
    vars: {
      get: (name) => {
        const entry = variables[name];
        if (!entry) return null;
        if (entry.isProtected) {
          write('warn', fillName(messages.protectedRead, name));
          return null;
        }
        return entry.value;
      },
    },
    env: {
      set: (name, value) => {
        if (variables[name]?.isProtected) throw new Error(fillName(messages.protectedWrite, name));
        const text = String(value);
        variables[name] = { value: text, isProtected: false };
        const existing = envChanges.findIndex((change) => change.name === name);
        if (existing === -1) envChanges.push({ name, value: text });
        else envChanges[existing] = { name, value: text };
      },
    },
    request,
    response: toMorayResponse(input),
    test: (name, body) => {
      tests.push({ name, body });
    },
    expect: createExpect(messages.matchers),
    log: (...values) => write('log', values.map(formatLogArgument).join(' ')),
  };
  return { api, request, logs, envChanges, tests };
}

/** Tests report in the order they were declared, whatever order they finish in. */
async function runTests(tests: RegisteredTest[]): Promise<ScriptTestResult[]> {
  const results: ScriptTestResult[] = [];
  for (const { name, body } of tests) {
    try {
      await body();
      results.push({ name, passed: true, message: null });
    } catch (error) {
      results.push({ name, passed: false, message: describeError(error) });
    }
  }
  return results;
}

export async function runScript(input: ScriptInput, evaluate: Evaluator): Promise<ScriptOutput> {
  const session = createSession(input);
  let error: string | null = null;
  let tests: ScriptTestResult[] = [];
  try {
    await evaluate(input.code, session.api);
    tests = await runTests(session.tests);
  } catch (caught) {
    error = describeError(caught);
    session.logs.push({ level: 'error', text: error });
  }
  return {
    request: session.request,
    envChanges: session.envChanges,
    tests,
    logs: session.logs,
    error,
  };
}
