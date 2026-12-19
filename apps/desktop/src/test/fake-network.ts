import type { NetworkMonitor } from '../data/sync/engine';

export type FakeNetwork = NetworkMonitor & { set: (online: boolean) => void };

/** A connectivity monitor the test flips by hand. */
export function createFakeNetwork(online = true): FakeNetwork {
  const listeners = new Set<(online: boolean) => void>();
  return {
    isOnline: () => online,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    set: (value) => {
      online = value;
      listeners.forEach((listener) => listener(value));
    },
  };
}
