import { describe, expect, it } from 'vitest';
import {
  MAX_PASSWORD_STRENGTH,
  MIN_PASSWORD_LENGTH,
  measurePasswordStrength,
  validateEmail,
  validateNewPassword,
} from './credentials';

describe('validateEmail', () => {
  it.each(['ana@example.com', '  ana@example.com  ', 'a.b+c@sub.example.org'])(
    'should_accept_%j',
    (email) => {
      expect(validateEmail(email)).toBeNull();
    },
  );

  it.each(['', 'ana', 'ana@', '@example.com', 'ana@example', 'a na@example.com'])(
    'should_reject_%j',
    (email) => {
      expect(validateEmail(email)).toBe('email-invalid');
    },
  );
});

describe('validateNewPassword', () => {
  it('should_accept_a_password_of_the_minimum_length', () => {
    expect(validateNewPassword('a'.repeat(MIN_PASSWORD_LENGTH))).toBeNull();
  });

  it('should_reject_a_shorter_password', () => {
    expect(validateNewPassword('a'.repeat(MIN_PASSWORD_LENGTH - 1))).toBe('password-too-short');
  });
});

describe('measurePasswordStrength', () => {
  it.each([
    ['short1', 0],
    ['onlyletters', 1],
    ['letters1', 2],
    ['letters1!', 3],
    ['a-much-longer-passphrase-1', MAX_PASSWORD_STRENGTH],
  ])('should_rate_%j_as_%i', (password, level) => {
    expect(measurePasswordStrength(password)).toBe(level);
  });
});
