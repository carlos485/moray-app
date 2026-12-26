export const MIN_PASSWORD_LENGTH = 8;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Number of segments in the strength meter; also the highest level `measurePasswordStrength` returns. */
export const MAX_PASSWORD_STRENGTH = 4;

const GOOD_PASSWORD_LENGTH = 12;

export type CredentialsProblem = 'email-invalid' | 'password-too-short';

export function validateEmail(email: string): CredentialsProblem | null {
  return EMAIL_PATTERN.test(email.trim()) ? null : 'email-invalid';
}

export function validateNewPassword(password: string): CredentialsProblem | null {
  return password.length >= MIN_PASSWORD_LENGTH ? null : 'password-too-short';
}

/** 0 for a password that is too short, then one level per criterion met: minimum length,
 * mixed letters and digits, a symbol, and a good length. Meant as feedback, not as a gate. */
export function measurePasswordStrength(password: string): number {
  if (validateNewPassword(password)) return 0;
  const criteria = [
    true,
    /[a-z]/i.test(password) && /\d/.test(password),
    /[^a-z\d]/i.test(password),
    password.length >= GOOD_PASSWORD_LENGTH,
  ];
  return criteria.filter(Boolean).length;
}
