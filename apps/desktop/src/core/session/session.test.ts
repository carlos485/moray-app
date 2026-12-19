import { describe, expect, it } from 'vitest';
import {
  classifyRefreshFailure,
  decideStartup,
  parseAuthCallback,
  parseSessionTokens,
  parseStoredSession,
  userDatabaseFileName,
  type StoredSession,
} from './session';

const USER_ID = '8f14e45f-ceea-4672-9b1a-0c6f2e0a1d3b';
const stored: StoredSession = { userId: USER_ID, email: 'ana@example.com' };

describe('parseStoredSession', () => {
  it('should_read_user_id_and_email_from_a_persisted_session', () => {
    const raw = JSON.stringify({
      access_token: 'x',
      user: { id: USER_ID, email: 'ana@example.com' },
    });

    expect(parseStoredSession(raw)).toEqual(stored);
  });

  it.each([null, '', 'not json', '{}', '{"user":{}}', '{"user":{"id":"../etc"}}'])(
    'should_return_null_for_%j',
    (raw) => {
      expect(parseStoredSession(raw)).toBeNull();
    },
  );

  it('should_default_the_email_to_empty_when_missing', () => {
    expect(parseStoredSession(JSON.stringify({ user: { id: USER_ID } }))?.email).toBe('');
  });
});

describe('userDatabaseFileName', () => {
  it('should_build_one_file_per_user', () => {
    expect(userDatabaseFileName(USER_ID)).toBe(`moray-${USER_ID}.db`);
  });

  it('should_lowercase_the_id_so_the_file_is_stable', () => {
    expect(userDatabaseFileName(USER_ID.toUpperCase())).toBe(`moray-${USER_ID}.db`);
  });

  it('should_reject_ids_that_could_escape_the_data_folder', () => {
    expect(() => userDatabaseFileName('../../evil')).toThrow();
  });
});

describe('classifyRefreshFailure', () => {
  it.each([[{ name: 'AuthRetryableFetchError', status: 0 }], [{ status: 0 }], [{ status: 503 }]])(
    'should_treat_%j_as_unreachable',
    (failure) => {
      expect(classifyRefreshFailure(failure)).toBe('unreachable');
    },
  );

  it.each([[{ name: 'AuthApiError', status: 400 }], [{ status: 401 }], [{}]])(
    'should_treat_%j_as_rejected',
    (failure) => {
      expect(classifyRefreshFailure(failure)).toBe('rejected');
    },
  );
});

describe('decideStartup', () => {
  it('should_sign_out_when_there_is_no_stored_session', () => {
    expect(decideStartup(null, null)).toEqual({ mode: 'signed-out' });
  });

  it('should_open_online_when_the_session_refreshed', () => {
    expect(decideStartup(stored, 'refreshed')).toEqual({ mode: 'online', session: stored });
  });

  it('should_open_offline_when_the_network_is_down_even_with_an_expired_token', () => {
    expect(decideStartup(stored, 'unreachable')).toEqual({ mode: 'offline', session: stored });
  });

  it('should_ask_to_sign_in_again_when_the_server_rejects_the_refresh', () => {
    expect(decideStartup(stored, 'rejected')).toEqual({ mode: 'reauthenticate', session: stored });
  });
});

describe('parseAuthCallback', () => {
  it('should_extract_the_pkce_code', () => {
    expect(parseAuthCallback('moray://auth/callback?code=abc123')).toEqual({
      kind: 'code',
      code: 'abc123',
    });
  });

  it('should_report_errors_from_the_query_string', () => {
    expect(
      parseAuthCallback('moray://auth/callback?error=access_denied&error_description=Link+expired'),
    ).toEqual({ kind: 'error', message: 'Link expired' });
  });

  it('should_report_errors_from_the_hash_fragment', () => {
    expect(
      parseAuthCallback('moray://auth/callback#error=access_denied&error_description=Link+expired'),
    ).toEqual({ kind: 'error', message: 'Link expired' });
  });

  it.each([
    'moray://other/callback?code=abc',
    'https://auth/callback?code=abc',
    'moray://auth/callback',
    'garbage',
  ])('should_ignore_%s', (url) => {
    expect(parseAuthCallback(url)).toEqual({ kind: 'ignored' });
  });
});

describe('parseSessionTokens', () => {
  it('should_read_both_tokens', () => {
    const raw = JSON.stringify({ access_token: 'a', refresh_token: 'r', user: {} });

    expect(parseSessionTokens(raw)).toEqual({ accessToken: 'a', refreshToken: 'r' });
  });

  it.each([null, '', 'nope', '{}', '{"access_token":"a"}', '{"access_token":1,"refresh_token":2}'])(
    'should_return_null_for_%j',
    (raw) => {
      expect(parseSessionTokens(raw)).toBeNull();
    },
  );
});
