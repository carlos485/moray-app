import { deepEqual, formatValue, readPath } from './format';
import type { MatcherMessages, MatcherName } from './types';

export class AssertionFailure extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AssertionFailure';
  }
}

type Check = { pass: boolean; expected?: unknown };

export interface Matchers {
  toBe(expected: unknown): void;
  toEqual(expected: unknown): void;
  toBeTruthy(): void;
  toBeFalsy(): void;
  toContain(expected: unknown): void;
  toMatch(expected: string | RegExp): void;
  toBeGreaterThan(expected: number): void;
  toBeLessThan(expected: number): void;
  toHaveProperty(path: string | string[], expected?: unknown): void;
}

export interface Expectation extends Matchers {
  not: Matchers;
}

function containsValue(actual: unknown, expected: unknown): boolean {
  if (typeof actual === 'string') return actual.includes(String(expected));
  return Array.isArray(actual) && actual.some((item) => deepEqual(item, expected));
}

function matches(actual: unknown, expected: string | RegExp): boolean {
  const pattern = typeof expected === 'string' ? new RegExp(expected) : expected;
  return typeof actual === 'string' && pattern.test(actual);
}

function hasProperty(actual: unknown, path: string | string[], expected: unknown[]): boolean {
  const read = readPath(actual, path);
  return read.found && (expected.length === 0 || deepEqual(read.value, expected[0]));
}

function numeric(value: unknown): number {
  return typeof value === 'number' ? value : Number.NaN;
}

function checks(actual: unknown): Record<MatcherName, (...args: unknown[]) => Check> {
  return {
    toBe: (expected) => ({ pass: Object.is(actual, expected), expected }),
    toEqual: (expected) => ({ pass: deepEqual(actual, expected), expected }),
    toBeTruthy: () => ({ pass: Boolean(actual) }),
    toBeFalsy: () => ({ pass: !actual }),
    toContain: (expected) => ({ pass: containsValue(actual, expected), expected }),
    toMatch: (expected) => ({ pass: matches(actual, expected as string | RegExp), expected }),
    toBeGreaterThan: (expected) => ({ pass: numeric(actual) > numeric(expected), expected }),
    toBeLessThan: (expected) => ({ pass: numeric(actual) < numeric(expected), expected }),
    toHaveProperty: (path, ...expected) => ({
      pass: hasProperty(actual, path as string | string[], expected),
      expected: expected.length > 0 ? expected[0] : path,
    }),
  };
}

function fill(template: string, actual: unknown, expected: unknown): string {
  return template
    .replace('{actual}', formatValue(actual))
    .replace('{expected}', formatValue(expected));
}

function matchersFor(
  actual: unknown,
  negated: boolean,
  messages: MatcherMessages,
): Record<string, (...args: unknown[]) => void> {
  const table = checks(actual);
  return Object.fromEntries(
    (Object.keys(table) as MatcherName[]).map((name) => [
      name,
      (...args: unknown[]) => {
        const { pass, expected } = table[name](...args);
        if (pass !== negated) return;
        throw new AssertionFailure(fill(messages[name][negated ? 1 : 0], actual, expected));
      },
    ]),
  );
}

/** `moray.expect(x).toBe(y)` and its `.not` form (SPEC §8.2). */
export function createExpect(messages: MatcherMessages): (actual: unknown) => Expectation {
  return (actual) =>
    ({
      ...matchersFor(actual, false, messages),
      not: matchersFor(actual, true, messages),
    }) as unknown as Expectation;
}
