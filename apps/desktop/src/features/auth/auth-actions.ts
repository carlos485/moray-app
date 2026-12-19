import {
  MIN_PASSWORD_LENGTH,
  validateEmail,
  validateNewPassword,
} from '../../core/session/credentials';
import type { AuthResult } from '../../data/auth/auth-service';
import { es } from '../../i18n/es';
import type { AuthStore } from '../../state/auth-store';

export type AuthMode = 'sign-in' | 'sign-up' | 'reset';

export interface Feedback {
  kind: 'error' | 'info';
  text: string;
}

type AuthActions = Pick<AuthStore, 'signIn' | 'signUp' | 'requestPasswordReset'>;

function describeFailure(result: Extract<AuthResult, { ok: false }>): Feedback {
  return { kind: 'error', text: es.auth.errors[result.code] };
}

function validate(mode: AuthMode, email: string, password: string): Feedback | null {
  if (validateEmail(email)) return { kind: 'error', text: es.auth.problems.emailInvalid };
  if (mode === 'sign-up' && validateNewPassword(password)) {
    return { kind: 'error', text: es.auth.problems.passwordTooShort(MIN_PASSWORD_LENGTH) };
  }
  return null;
}

/** Runs the form's action and turns its outcome into the message to show. Returns `null` when
 * nothing needs saying (a successful sign-in replaces the screen). */
export async function submitAuthForm(
  actions: AuthActions,
  mode: AuthMode,
  rawEmail: string,
  password: string,
): Promise<Feedback | null> {
  const email = rawEmail.trim();
  const invalid = validate(mode, email, password);
  if (invalid) return invalid;

  if (mode === 'reset') {
    const result = await actions.requestPasswordReset(email);
    return result.ok ? { kind: 'info', text: es.auth.resetSent(email) } : describeFailure(result);
  }
  if (mode === 'sign-up') {
    const result = await actions.signUp(email, password);
    if (!result.ok) return describeFailure(result);
    return result.value === 'confirmation-sent'
      ? { kind: 'info', text: es.auth.confirmationSent(email) }
      : null;
  }
  const result = await actions.signIn(email, password);
  return result.ok ? null : describeFailure(result);
}
