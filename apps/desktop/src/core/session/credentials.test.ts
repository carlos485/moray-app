import { describe, expect, it } from 'vitest';
import { MIN_PASSWORD_LENGTH, validateEmail, validateNewPassword } from './credentials';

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
