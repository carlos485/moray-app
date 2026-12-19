import { createContext, useContext } from 'react';
import { useStore } from 'zustand';
import type { AuthStore, AuthStoreApi } from './auth-store';

export const AuthContext = createContext<AuthStoreApi | null>(null);

/** `null` when the tree is rendered without an account (the shell on its own in tests). */
export function useOptionalAuthStore(): AuthStoreApi | null {
  return useContext(AuthContext);
}

export function useAuth<Selected>(selector: (state: AuthStore) => Selected): Selected {
  const store = useOptionalAuthStore();
  if (!store) throw new Error('AuthContext is missing: wrap the tree in <AuthGate>.');
  return useStore(store, selector);
}
