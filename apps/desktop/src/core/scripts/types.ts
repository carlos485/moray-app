export type ScriptPhase = 'pre' | 'post';

export interface VariableSnapshotEntry {
  value: string;
  /** Protected values are never in the snapshot: only the fact that they exist (SPEC §5.6). */
  isProtected: boolean;
}

export type VariableSnapshot = Record<string, VariableSnapshotEntry>;

/** The request as a pre-script sees and edits it: the endpoint's templates, not resolved values. */
export interface ScriptRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | null;
}

export interface ScriptResponse {
  status: number;
  /** Header names in lower case. */
  headers: Record<string, string>;
  text: string;
  timeMs: number;
  size: number;
}

export const MATCHER_NAMES = [
  'toBe',
  'toEqual',
  'toBeTruthy',
  'toBeFalsy',
  'toContain',
  'toMatch',
  'toBeGreaterThan',
  'toBeLessThan',
  'toHaveProperty',
] as const;

export type MatcherName = (typeof MATCHER_NAMES)[number];

/** `[message, negated message]` with `{actual}` and `{expected}` placeholders. */
export type MatcherMessages = Record<MatcherName, [string, string]>;

/** Texts the runtime produces, injected so they live in `i18n/es.ts` and survive the worker. */
export interface ScriptMessages {
  /** `{name}` placeholder. */
  protectedRead: string;
  protectedWrite: string;
  invalidJson: string;
  timeout: string;
  workerFailed: string;
  /** `{method}` placeholder. */
  invalidMethod: string;
  matchers: MatcherMessages;
}

export interface ScriptInput {
  phase: ScriptPhase;
  code: string;
  variables: VariableSnapshot;
  request: ScriptRequest;
  response: ScriptResponse | null;
  messages: ScriptMessages;
}

export interface ScriptTestResult {
  name: string;
  passed: boolean;
  /** Why it failed; `null` when it passed. */
  message: string | null;
}

export type ScriptLogLevel = 'log' | 'warn' | 'error';

export interface ScriptLog {
  level: ScriptLogLevel;
  text: string;
}

export interface EnvChange {
  name: string;
  value: string;
}

export interface ScriptOutput {
  request: ScriptRequest;
  envChanges: EnvChange[];
  tests: ScriptTestResult[];
  logs: ScriptLog[];
  /** The script threw or ran out of time; the request must not be sent after a failed pre-script. */
  error: string | null;
}
