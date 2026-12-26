import { createStore, type StoreApi } from 'zustand/vanilla';
import type { StartupDecision, StoredSession } from '../core/session/session';
import type { DeepLinkSource } from '../data/auth/deep-link';
import type {
  AuthEvent,
  AuthResult,
  AuthService,
  OAuthProvider,
  SignUpStatus,
} from '../data/auth/auth-service';

export type AuthPhase = 'starting' | 'signed-out' | 'online' | 'offline' | 'reauthenticate';

export interface SignOutOptions {
  deleteLocalData: boolean;
}

export interface AuthStore {
  phase: AuthPhase;
  session: StoredSession | null;
  /** True after a password-recovery link: the user must choose a new password. */
  recovering: boolean;
  /** Last problem reported by a deep link (expired confirmation, denied OAuth, …). */
  linkError: string | null;
  initialize: () => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<AuthResult<SignUpStatus>>;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signInWithOAuth: (provider: OAuthProvider) => Promise<AuthResult>;
  requestPasswordReset: (email: string) => Promise<AuthResult>;
  updatePassword: (password: string) => Promise<AuthResult>;
  signOut: (options: SignOutOptions) => Promise<AuthResult>;
  dismissLinkError: () => void;
}

export type AuthStoreApi = StoreApi<AuthStore>;

export interface AuthStoreDependencies {
  service: AuthService;
  deepLinks: DeepLinkSource;
  /** Closes and removes the user's local database. */
  deleteLocalData: (userId: string) => Promise<void>;
  /** Removes the vault key from this computer (SPEC §5.6: signing out forgets it). */
  forgetDevice?: (userId: string) => Promise<void>;
}

function phaseFor(decision: StartupDecision): Pick<AuthStore, 'phase' | 'session'> {
  if (decision.mode === 'signed-out') return { phase: 'signed-out', session: null };
  return { phase: decision.mode, session: decision.session };
}

export function createAuthStore(dependencies: AuthStoreDependencies): AuthStoreApi {
  const { service, deepLinks, deleteLocalData, forgetDevice } = dependencies;
  let initialization: Promise<void> | null = null;

  return createStore<AuthStore>((set, get) => {
    const handleEvent = (event: AuthEvent) => {
      if (event.type === 'signed-in') {
        set({ phase: 'online', session: event.session, linkError: null });
      } else if (event.type === 'signed-out') {
        set({ phase: 'signed-out', session: null, recovering: false });
      } else if (event.type === 'password-recovery') {
        set({ recovering: true });
      } else if (get().phase === 'offline' || get().phase === 'reauthenticate') {
        set({ phase: 'online' });
      }
    };

    const handleDeepLinks = async (urls: string[]) => {
      for (const url of urls) {
        const result = await service.handleCallback(url);
        if (result && !result.ok) set({ linkError: result.message });
      }
    };

    const start = async () => {
      service.subscribe(handleEvent);
      await deepLinks((urls) => void handleDeepLinks(urls));
      const decision = await service.restore();
      // A deep link may have signed the user in while the stored session was being checked.
      if (get().phase === 'starting') set(phaseFor(decision));
    };

    return {
      phase: 'starting',
      session: null,
      recovering: false,
      linkError: null,
      initialize: () => (initialization ??= start()),
      signUp: (email, password, name) => service.signUp(email, password, name),
      signIn: (email, password) => service.signIn(email, password),
      signInWithOAuth: (provider) => service.signInWithOAuth(provider),
      requestPasswordReset: (email) => service.requestPasswordReset(email),
      updatePassword: async (password) => {
        const result = await service.updatePassword(password);
        if (result.ok) set({ recovering: false });
        return result;
      },
      signOut: async ({ deleteLocalData: shouldDelete }) => {
        const userId = get().session?.userId;
        if (userId && forgetDevice) {
          try {
            await forgetDevice(userId);
          } catch (error) {
            return { ok: false, code: 'unknown', message: String(error) };
          }
        }
        const result = await service.signOut();
        if (!result.ok) return result;
        set({ phase: 'signed-out', session: null, recovering: false });
        if (shouldDelete && userId) await deleteLocalData(userId);
        return result;
      },
      dismissLinkError: () => set({ linkError: null }),
    };
  });
}
