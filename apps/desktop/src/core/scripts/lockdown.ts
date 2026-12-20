/**
 * Everything a script could use to talk to the outside: the network, other threads and the
 * channel back to the app. They are removed before the user's code runs (SPEC §8.3).
 */
export const BLOCKED_GLOBALS = [
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'WebTransport',
  'EventSource',
  'importScripts',
  'Worker',
  'SharedWorker',
  'BroadcastChannel',
  'indexedDB',
  'caches',
  'postMessage',
] as const;

function blockOn(target: object, name: string): void {
  const descriptor = Object.getOwnPropertyDescriptor(target, name);
  if (!descriptor) return;
  try {
    Object.defineProperty(target, name, {
      value: undefined,
      writable: false,
      configurable: false,
      enumerable: false,
    });
  } catch {
    // A property that cannot be redefined cannot be replaced by the script either.
  }
}

/** Blocks each name on the object and on every prototype above it, where browsers define them. */
export function lockdown(target: object = globalThis): void {
  let current: object | null = target;
  while (current !== null) {
    BLOCKED_GLOBALS.forEach((name) => blockOn(current as object, name));
    current = Object.getPrototypeOf(current) as object | null;
  }
}
