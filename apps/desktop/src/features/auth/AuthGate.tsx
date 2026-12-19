import { useCallback, useEffect, useState } from 'react';
import App from '../../App';
import { es } from '../../i18n/es';
import { AuthContext, useAuth } from '../../state/auth-context';
import type { AuthStoreApi } from '../../state/auth-store';
import { bootstrapStores } from '../../state/bootstrap';
import { getDefaultAuthStore } from '../../state/default-auth-store';
import { AuthScreen } from './AuthScreen';
import { NewPasswordScreen } from './NewPasswordScreen';

function SignedInApp({ userId }: { userId: string }) {
  const loadStores = useCallback(() => bootstrapStores(userId), [userId]);
  return <App key={userId} loadStores={loadStores} />;
}

function GateContent() {
  const phase = useAuth((state) => state.phase);
  const recovering = useAuth((state) => state.recovering);
  const userId = useAuth((state) => state.session?.userId ?? null);

  if (phase === 'starting') {
    return (
      <main className="flex h-screen items-center justify-center bg-bg text-fg-muted">
        <p role="status">{es.app.loading}</p>
      </main>
    );
  }
  if (recovering) return <NewPasswordScreen />;
  if ((phase === 'online' || phase === 'offline') && userId) return <SignedInApp userId={userId} />;
  return <AuthScreen />;
}

interface AuthGateProps {
  store?: AuthStoreApi;
}

/** Decides what the window shows from the session: login, password reset or the workspace. */
export function AuthGate({ store }: AuthGateProps) {
  const [resolvedStore] = useState(() => store ?? getDefaultAuthStore());

  useEffect(() => {
    resolvedStore
      .getState()
      .initialize()
      .catch((error: unknown) => console.error('Could not restore the session', error));
  }, [resolvedStore]);

  return (
    <AuthContext.Provider value={resolvedStore}>
      <GateContent />
    </AuthContext.Provider>
  );
}
