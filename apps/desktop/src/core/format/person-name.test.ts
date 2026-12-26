import { describe, expect, it } from 'vitest';
import { nameFromEmail } from './person-name';

describe('nameFromEmail', () => {
  it.each([
    ['carlos@correo.com', 'Carlos'],
    ['ana.quispe@correo.com', 'Ana'],
    ['luis_mamani@correo.com', 'Luis'],
    ['', null],
    [undefined, null],
    ['@correo.com', null],
  ])('should_turn_%j_into_%j', (email, expected) => {
    expect(nameFromEmail(email)).toBe(expected);
  });
});
