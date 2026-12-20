const JSON_INDENT = 0;

/** Readable text for any value, never throwing (cycles, bigint, symbols…). */
export function formatValue(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value);
  if (value === undefined) return 'undefined';
  if (typeof value === 'function') return '[función]';
  try {
    return JSON.stringify(value, null, JSON_INDENT) ?? String(value);
  } catch {
    return String(value);
  }
}

/** For `moray.log`: strings stay as they are, everything else is formatted. */
export function formatLogArgument(value: unknown): string {
  return typeof value === 'string' ? value : formatValue(value);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function deepEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (!isObject(left) || !isObject(right)) return false;
  if (Array.isArray(left) !== Array.isArray(right)) return false;
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  return (
    leftKeys.length === rightKeys.length &&
    leftKeys.every((key) => key in right && deepEqual(left[key], right[key]))
  );
}

/** Reads `a.b.0.c` (or `['a', 'b']`) from a value; `found` is false when any step is missing. */
export function readPath(
  value: unknown,
  path: string | string[],
): { found: boolean; value: unknown } {
  const steps = Array.isArray(path) ? path : path.split('.');
  let current = value;
  for (const step of steps) {
    if (!isObject(current) || !(step in current)) return { found: false, value: undefined };
    current = current[step];
  }
  return { found: true, value: current };
}
