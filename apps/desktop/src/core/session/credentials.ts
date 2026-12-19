export const MIN_PASSWORD_LENGTH = 8;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type CredentialsProblem = 'email-invalid' | 'password-too-short';

export function validateEmail(email: string): CredentialsProblem | null {
  return EMAIL_PATTERN.test(email.trim()) ? null : 'email-invalid';
}

export function validateNewPassword(password: string): CredentialsProblem | null {
  return password.length >= MIN_PASSWORD_LENGTH ? null : 'password-too-short';
}
