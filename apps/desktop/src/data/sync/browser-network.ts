import type { NetworkMonitor } from './engine';

/** `navigator.onLine` only says whether there is a network interface, not whether the server is
 * reachable; the engine also treats failed requests as offline. */
export const browserNetwork: NetworkMonitor = {
  isOnline: () => navigator.onLine,
  subscribe: (listener) => {
    const goOnline = () => listener(true);
    const goOffline = () => listener(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  },
};
