import { describe, expect, it, vi } from 'vitest';
import type { ConcreteAuth } from '../model';
import {
  createTokenCache,
  getOAuth2Token,
  OAuth2TokenError,
  type TokenResponse,
} from './oauth2-token';

const auth = {
  type: 'oauth2',
  tokenUrl: 'https://auth.test/token',
  clientId: 'id',
  clientSecret: 's e&c',
  scope: 'read write',
} satisfies Extract<ConcreteAuth, { type: 'oauth2' }>;

const tokenResponse = (body: object, status = 200): TokenResponse => ({
  status,
  bodyText: JSON.stringify(body),
});

describe('getOAuth2Token', () => {
  it('should_post_client_credentials_as_urlencoded_form', async () => {
    const send = vi.fn().mockResolvedValue(tokenResponse({ access_token: 'tok' }));

    const token = await getOAuth2Token(auth, send, createTokenCache());

    expect(token).toBe('tok');
    expect(send).toHaveBeenCalledWith({
      method: 'POST',
      url: 'https://auth.test/token',
      headers: [{ name: 'Content-Type', value: 'application/x-www-form-urlencoded' }],
      body: {
        type: 'raw',
        content:
          'grant_type=client_credentials&client_id=id&client_secret=s%20e%26c&scope=read%20write',
      },
    });
  });

  it('should_reuse_the_cached_token_until_it_expires', async () => {
    const send = vi.fn().mockResolvedValue(tokenResponse({ access_token: 'tok', expires_in: 100 }));
    const cache = createTokenCache();
    let clock = 0;

    await getOAuth2Token(auth, send, cache, () => clock);
    clock = 60_000;
    await getOAuth2Token(auth, send, cache, () => clock);
    clock = 80_000;
    await getOAuth2Token(auth, send, cache, () => clock);

    expect(send).toHaveBeenCalledTimes(2);
  });

  it('should_not_share_tokens_between_different_scopes', async () => {
    const send = vi.fn().mockResolvedValue(tokenResponse({ access_token: 'tok' }));
    const cache = createTokenCache();

    await getOAuth2Token(auth, send, cache);
    await getOAuth2Token({ ...auth, scope: 'admin' }, send, cache);

    expect(send).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['a non success status', tokenResponse({ error: 'bad' }, 401)],
    ['a body that is not json', { status: 200, bodyText: 'nope' }],
    ['a response without access_token', tokenResponse({ token_type: 'x' })],
    ['an empty body', { status: 200, bodyText: null }],
  ])('should_fail_with_a_clear_error_on_%s', async (_label, response) => {
    const send = vi.fn().mockResolvedValue(response);

    await expect(getOAuth2Token(auth, send, createTokenCache())).rejects.toBeInstanceOf(
      OAuth2TokenError,
    );
  });
});
