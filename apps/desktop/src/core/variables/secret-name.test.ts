import { describe, expect, it } from 'vitest';
import { looksLikeSecretName } from './secret-name';

describe('looksLikeSecretName', () => {
  it.each(['token', 'apiKey', 'DB_PASSWORD', 'client_secret', 'authHeader', 'credentials', 'pass'])(
    'should_treat_%s_as_secret',
    (name) => {
      expect(looksLikeSecretName(name)).toBe(true);
    },
  );

  it.each(['host', 'baseUrl', 'userId'])('should_not_treat_%s_as_secret', (name) => {
    expect(looksLikeSecretName(name)).toBe(false);
  });
});
