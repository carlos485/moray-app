import { useEffect, useState } from 'react';
import { AppShell } from './features/layout/AppShell';
import { SettingsRuntime } from './features/settings/SettingsRuntime';
import { SyncRuntime } from './features/sync/SyncRuntime';
import { es } from './i18n/es';
import type { Stores } from './state/stores';
import { StoresContext } from './state/stores-context';

type LoadState = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; stores: Stores };

interface AppProps {
  loadStores: () => Promise<Stores>;
}

export default function App({ loadStores }: AppProps) {
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    loadStores().then(
      (stores) => {
        if (!cancelled) setState({ status: 'ready', stores });
      },
      (error: unknown) => {
        console.error('Could not open the local database', error);
        if (!cancelled) setState({ status: 'failed' });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [loadStores]);

  if (state.status === 'ready') {
    return (
      <StoresContext.Provider value={state.stores}>
        <AppShell />
        <SyncRuntime />
        <SettingsRuntime />
      </StoresContext.Provider>
    );
  }

  return (
    <main className="flex h-screen flex-col items-center justify-center gap-2 bg-bg text-fg">
      <h1 className="text-2xl font-semibold">{es.app.name}</h1>
      <p role={state.status === 'failed' ? 'alert' : 'status'} className="text-fg-muted">
        {state.status === 'failed' ? es.app.loadFailed : es.app.loading}
      </p>
    </main>
  );
}
