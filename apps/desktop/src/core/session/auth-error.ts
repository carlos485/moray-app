import { classifyRefreshFailure, type AuthFailure } from './session';

export type AuthErrorCode =
  | 'invalid-credentials'
  | 'email-not-confirmed'
  | 'already-registered'
  | 'weak-password'
  | 'rate-limited'
  | 'network'
  | 'unknown';

export interface AuthErrorSource extends AuthFailure {
  code?: string;
}

const CODE_BY_SUPABASE_CODE: Record<string, AuthErrorCode> = {
  invalid_credentials: 'invalid-credentials',
  email_not_confirmed: 'email-not-confirmed',
  user_already_exists: 'already-registered',
  email_exists: 'already-registered',
  weak_password: 'weak-password',
  over_request_rate_limit: 'rate-limited',
  over_email_send_rate_limit: 'rate-limited',
};

export function toAuthErrorCode(error: AuthErrorSource): AuthErrorCode {
  const known = error.code ? CODE_BY_SUPABASE_CODE[error.code] : undefined;
  if (known) return known;
  return classifyRefreshFailure(error) === 'unreachable' ? 'network' : 'unknown';
}
