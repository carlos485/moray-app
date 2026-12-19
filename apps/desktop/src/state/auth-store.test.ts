import { describe, expect, it, vi } from 'vitest';
import type { StartupDecision, StoredSession } from '../core/session/session';
import type { DeepLinkListener } from '../data/auth/deep-link';
import type { AuthEvent, AuthResult, AuthService } from '../data/auth/auth-service';
import { createAuthStore } from './auth-store';

const SESSION: StoredSession = { userId: '8f14e45f-ceea-4672-9b1a-0c6f2e0a1d3b', email: 'a@b.co' };
const OK: AuthResult = { ok: true, value: undefined };

function setup(decision: StartupDecision = { mode: 'signed-out' }) {
  let emit: (event: AuthEvent) => void = () => undefined;
  let deliverLinks: DeepLinkListener = () => undefined;
  const service = {
    restore: vi.fn().mockResolvedValue(decision),
    signUp: vi.fn(),
    signIn: vi.fn().mockResolvedValue(OK),
    signInWithOAuth: vi.fn(),
    requestPasswordReset: vi.fn(),
    updatePassword: vi.fn().mockResolvedValue(OK),
    handleCallback: vi.fn().mockResolvedValue(OK),
    signOut: vi.fn().mockResolvedValue(OK),
    subscribe: vi.fn((listener: (event: AuthEvent) => void) => {
      emit = listener;
      return () => undefined;
    }),
  } satisfies AuthService;
  const deleteLocalData = vi.fn().mockResolvedValue(undefined);
  const store = createAuthStore({
    service,
    deepLinks: (listener) => {
      deliverLinks = listener;
      return Promise.resolve(() => undefined);
    },
    deleteLocalData,
  });
  return {
    store,
    service,
    deleteLocalData,
    emit: (event: AuthEvent) => emit(event),
    deliver: (...urls: string[]) => deliverLinks(urls),
  };
}

describe('initialize', () => {
  it('should_start_in_the_starting_phase', () => {
    expect(setup().store.getState().phase).toBe('starting');
  });

  it.each<[StartupDecision, string]>([
    [{ mode: 'signed-out' }, 'signed-out'],
    [{ mode: 'online', session: SESSION }, 'online'],
    [{ mode: 'offline', session: SESSION }, 'offline'],
    [{ mode: 'reauthenticate', session: SESSION }, 'reauthenticate'],
  ])('should_apply_the_startup_decision_%j', async (decision, phase) => {
    const { store } = setup(decision);

    await store.getState().initialize();

    expect(store.getState().phase).toBe(phase);
  });

  it('should_run_only_once_when_called_twice_as_strict_mode_does', async () => {
    const { store, service } = setup();

    await Promise.all([store.getState().initialize(), store.getState().initialize()]);

    expect(service.restore).toHaveBeenCalledOnce();
    expect(service.subscribe).toHaveBeenCalledOnce();
  });

  it('should_not_let_a_late_restore_overwrite_a_sign_in_from_a_deep_link', async () => {
    const { store, emit } = setup({ mode: 'signed-out' });
    const pending = store.getState().initialize();

    emit({ type: 'signed-in', session: SESSION });
    await pending;

    expect(store.getState().phase).toBe('online');
  });
});

describe('auth events', () => {
  it('should_go_online_with_the_session_when_signed_in', async () => {
    const { store, emit } = setup();
    await store.getState().initialize();

    emit({ type: 'signed-in', session: SESSION });

    expect(store.getState()).toMatchObject({ phase: 'online', session: SESSION });
  });

  it('should_return_online_when_a_token_refresh_succeeds_after_being_offline', async () => {
    const { store, emit } = setup({ mode: 'offline', session: SESSION });
    await store.getState().initialize();

    emit({ type: 'token-refreshed' });

    expect(store.getState().phase).toBe('online');
  });

  it('should_flag_recovery_until_the_password_is_updated', async () => {
    const { store, emit } = setup();
    await store.getState().initialize();

    emit({ type: 'password-recovery' });
    expect(store.getState().recovering).toBe(true);
    await store.getState().updatePassword('new-secret-1');

    expect(store.getState().recovering).toBe(false);
  });
});

describe('deep links', () => {
  it('should_hand_every_link_to_the_service', async () => {
    const { store, service, deliver } = setup();
    await store.getState().initialize();

    deliver('moray://auth/callback?code=abc');

    await vi.waitFor(() =>
      expect(service.handleCallback).toHaveBeenCalledWith('moray://auth/callback?code=abc'),
    );
  });

  it('should_keep_the_error_of_a_failed_callback_until_dismissed', async () => {
    const { store, service, deliver } = setup();
    service.handleCallback.mockResolvedValue({ ok: false, code: 'unknown', message: 'Expired' });
    await store.getState().initialize();

    deliver('moray://auth/callback?error=x');
    await vi.waitFor(() => expect(store.getState().linkError).toBe('Expired'));
    store.getState().dismissLinkError();

    expect(store.getState().linkError).toBeNull();
  });
});

describe('signOut', () => {
  it('should_keep_local_data_by_default', async () => {
    const { store, deleteLocalData } = setup({ mode: 'online', session: SESSION });
    await store.getState().initialize();

    await store.getState().signOut({ deleteLocalData: false });

    expect(store.getState()).toMatchObject({ phase: 'signed-out', session: null });
    expect(deleteLocalData).not.toHaveBeenCalled();
  });

  it('should_delete_the_local_database_of_that_user_when_requested', async () => {
    const { store, deleteLocalData } = setup({ mode: 'online', session: SESSION });
    await store.getState().initialize();

    await store.getState().signOut({ deleteLocalData: true });

    expect(deleteLocalData).toHaveBeenCalledWith(SESSION.userId);
  });

  it('should_stay_signed_in_and_keep_data_when_sign_out_fails', async () => {
    const { store, service, deleteLocalData } = setup({ mode: 'online', session: SESSION });
    service.signOut.mockResolvedValue({ ok: false, code: 'unknown', message: 'nope' });
    await store.getState().initialize();

    const result = await store.getState().signOut({ deleteLocalData: true });

    expect(result.ok).toBe(false);
    expect(store.getState().phase).toBe('online');
    expect(deleteLocalData).not.toHaveBeenCalled();
  });
});
