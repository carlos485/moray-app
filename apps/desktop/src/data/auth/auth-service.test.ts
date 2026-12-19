import { describe, expect, it, vi } from 'vitest';
import { AUTH_CALLBACK_URL } from '../../core/session/session';
import { createAuthService, type AuthApi, type AuthEvent } from './auth-service';

const USER_ID = '8f14e45f-ceea-4672-9b1a-0c6f2e0a1d3b';
const STORED = JSON.stringify({ user: { id: USER_ID, email: 'ana@example.com' } });
const SESSION = { user: { id: USER_ID, email: 'ana@example.com' } };
const OK = { data: {}, error: null };

function createFakeAuth(overrides: Partial<AuthApi> = {}): AuthApi {
  return {
    getSession: vi.fn().mockResolvedValue({ data: { session: SESSION }, error: null }),
    signUp: vi
      .fn()
      .mockResolvedValue({ data: { session: null, user: { identities: [{}] } }, error: null }),
    signInWithPassword: vi.fn().mockResolvedValue(OK),
    signInWithOAuth: vi
      .fn()
      .mockResolvedValue({ data: { url: 'https://auth.test/authorize' }, error: null }),
    resetPasswordForEmail: vi.fn().mockResolvedValue(OK),
    exchangeCodeForSession: vi.fn().mockResolvedValue(OK),
    updateUser: vi.fn().mockResolvedValue(OK),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    onAuthStateChange: vi
      .fn()
      .mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
    ...overrides,
  };
}

function createService(auth: AuthApi, stored: string | null = STORED) {
  const openExternalUrl = vi.fn().mockResolvedValue(undefined);
  const service = createAuthService({
    auth,
    readStoredSession: () => Promise.resolve(stored),
    openExternalUrl,
  });
  return { service, openExternalUrl };
}

describe('restore', () => {
  it('should_be_signed_out_without_a_stored_session', async () => {
    const { service } = createService(createFakeAuth(), null);

    expect(await service.restore()).toEqual({ mode: 'signed-out' });
  });

  it('should_open_online_when_the_session_is_valid', async () => {
    const { service } = createService(createFakeAuth());

    expect(await service.restore()).toMatchObject({ mode: 'online' });
  });

  it('should_open_offline_when_the_refresh_cannot_reach_the_server', async () => {
    const auth = createFakeAuth({
      getSession: vi.fn().mockResolvedValue({
        data: { session: null },
        error: { name: 'AuthRetryableFetchError', status: 0, message: 'fetch failed' },
      }),
    });
    const { service } = createService(auth);

    expect(await service.restore()).toEqual({
      mode: 'offline',
      session: { userId: USER_ID, email: 'ana@example.com' },
    });
  });

  it('should_ask_to_reauthenticate_when_the_server_rejects_the_refresh', async () => {
    const auth = createFakeAuth({
      getSession: vi.fn().mockResolvedValue({
        data: { session: null },
        error: { name: 'AuthApiError', status: 400, message: 'Invalid Refresh Token' },
      }),
    });
    const { service } = createService(auth);

    expect(await service.restore()).toMatchObject({ mode: 'reauthenticate' });
  });
});

describe('signUp', () => {
  it('should_request_email_confirmation_through_the_deep_link', async () => {
    const auth = createFakeAuth();
    const { service } = createService(auth);

    const result = await service.signUp('ana@example.com', 'secret-pass');

    expect(result).toEqual({ ok: true, value: 'confirmation-sent' });
    expect(auth.signUp).toHaveBeenCalledWith({
      email: 'ana@example.com',
      password: 'secret-pass',
      options: { emailRedirectTo: AUTH_CALLBACK_URL },
    });
  });

  it('should_report_an_existing_account_hidden_behind_empty_identities', async () => {
    const auth = createFakeAuth({
      signUp: vi
        .fn()
        .mockResolvedValue({ data: { session: null, user: { identities: [] } }, error: null }),
    });
    const { service } = createService(auth);

    expect(await service.signUp('ana@example.com', 'secret-pass')).toMatchObject({
      ok: false,
      code: 'already-registered',
    });
  });
});

describe('signIn', () => {
  it('should_map_wrong_credentials_to_a_code', async () => {
    const auth = createFakeAuth({
      signInWithPassword: vi.fn().mockResolvedValue({
        data: {},
        error: { code: 'invalid_credentials', status: 400, message: 'Invalid login credentials' },
      }),
    });
    const { service } = createService(auth);

    expect(await service.signIn('ana@example.com', 'bad')).toMatchObject({
      ok: false,
      code: 'invalid-credentials',
    });
  });
});

describe('signInWithOAuth', () => {
  it('should_open_the_provider_url_in_the_system_browser_with_pkce_redirect', async () => {
    const auth = createFakeAuth();
    const { service, openExternalUrl } = createService(auth);

    const result = await service.signInWithOAuth('github');

    expect(result.ok).toBe(true);
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'github',
      options: { redirectTo: AUTH_CALLBACK_URL, skipBrowserRedirect: true },
    });
    expect(openExternalUrl).toHaveBeenCalledWith('https://auth.test/authorize');
  });
});

describe('handleCallback', () => {
  it('should_exchange_the_code_for_a_session', async () => {
    const auth = createFakeAuth();
    const { service } = createService(auth);

    const result = await service.handleCallback('moray://auth/callback?code=abc');

    expect(result).toEqual({ ok: true, value: undefined });
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('abc');
  });

  it('should_surface_provider_errors_without_exchanging', async () => {
    const auth = createFakeAuth();
    const { service } = createService(auth);

    const result = await service.handleCallback(
      'moray://auth/callback?error=access_denied&error_description=Denied',
    );

    expect(result).toMatchObject({ ok: false, message: 'Denied' });
    expect(auth.exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it('should_return_null_for_links_that_are_not_auth_callbacks', async () => {
    const { service } = createService(createFakeAuth());

    expect(await service.handleCallback('moray://something/else')).toBeNull();
  });
});

describe('subscribe', () => {
  it('should_translate_supabase_events_and_allow_unsubscribing', () => {
    const unsubscribe = vi.fn();
    let emit: (event: string, session: typeof SESSION | null) => void = () => undefined;
    const auth = createFakeAuth({
      onAuthStateChange: vi.fn().mockImplementation((callback) => {
        emit = callback;
        return { data: { subscription: { unsubscribe } } };
      }),
    });
    const { service } = createService(auth);
    const events: AuthEvent[] = [];

    const stop = service.subscribe((event) => events.push(event));
    emit('SIGNED_IN', SESSION);
    emit('PASSWORD_RECOVERY', SESSION);
    emit('TOKEN_REFRESHED', SESSION);
    emit('SIGNED_OUT', null);
    stop();

    expect(events).toEqual([
      { type: 'signed-in', session: { userId: USER_ID, email: 'ana@example.com' } },
      { type: 'password-recovery' },
      { type: 'token-refreshed' },
      { type: 'signed-out' },
    ]);
    expect(unsubscribe).toHaveBeenCalledOnce();
  });
});
