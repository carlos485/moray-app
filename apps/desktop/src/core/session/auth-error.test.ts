import { describe, expect, it } from 'vitest';
import { toAuthErrorCode } from './auth-error';

describe('toAuthErrorCode', () => {
  it.each([
    ['invalid_credentials', 'invalid-credentials'],
    ['email_not_confirmed', 'email-not-confirmed'],
    ['user_already_exists', 'already-registered'],
    ['email_exists', 'already-registered'],
    ['weak_password', 'weak-password'],
    ['over_email_send_rate_limit', 'rate-limited'],
  ])('should_map_supabase_code_%s_to_%s', (code, expected) => {
    expect(toAuthErrorCode({ code, status: 400 })).toBe(expected);
  });

  it('should_report_network_when_the_server_is_unreachable', () => {
    expect(toAuthErrorCode({ name: 'AuthRetryableFetchError', status: 0 })).toBe('network');
  });

  it('should_fall_back_to_unknown_for_unrecognised_failures', () => {
    expect(toAuthErrorCode({ code: 'something_new', status: 400 })).toBe('unknown');
  });
});
