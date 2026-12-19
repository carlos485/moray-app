import type { ConcreteAuth } from '../model';
import type { HttpRequestSpec } from '../request/types';
import { oauth2CacheKey } from './auth';

type OAuth2Auth = Extract<ConcreteAuth, { type: 'oauth2' }>;

const DEFAULT_TOKEN_LIFETIME_SECONDS = 3600;
const EXPIRY_MARGIN_MS = 30_000;
const MILLIS_PER_SECOND = 1000;
const HTTP_OK_MIN = 200;
const HTTP_OK_MAX = 299;

export interface TokenResponse {
  status: number;
  bodyText: string | null;
}

export type TokenSender = (request: HttpRequestSpec) => Promise<TokenResponse>;

interface CachedToken {
  accessToken: string;
  expiresAt: number;
}

export interface TokenCache {
  get(key: string): CachedToken | undefined;
  set(key: string, token: CachedToken): void;
}

export class OAuth2TokenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OAuth2TokenError';
  }
}

export function createTokenCache(): TokenCache {
  const tokens = new Map<string, CachedToken>();
  return { get: (key) => tokens.get(key), set: (key, token) => void tokens.set(key, token) };
}

function tokenRequest(auth: OAuth2Auth): HttpRequestSpec {
  const fields: [string, string][] = [
    ['grant_type', 'client_credentials'],
    ['client_id', auth.clientId],
    ['client_secret', auth.clientSecret],
  ];
  if (auth.scope) fields.push(['scope', auth.scope]);
  const content = fields
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');

  return {
    method: 'POST',
    url: auth.tokenUrl,
    headers: [{ name: 'Content-Type', value: 'application/x-www-form-urlencoded' }],
    body: { type: 'raw', content },
  };
}

function parseToken(response: TokenResponse, now: number): CachedToken {
  if (response.status < HTTP_OK_MIN || response.status > HTTP_OK_MAX) {
    throw new OAuth2TokenError(`The token endpoint answered with status ${response.status}.`);
  }
  let payload: { access_token?: unknown; expires_in?: unknown };
  try {
    payload = JSON.parse(response.bodyText ?? '') as typeof payload;
  } catch {
    throw new OAuth2TokenError('The token endpoint did not return valid JSON.');
  }
  if (typeof payload.access_token !== 'string' || payload.access_token === '') {
    throw new OAuth2TokenError('The token endpoint response has no access_token.');
  }
  const lifetime =
    typeof payload.expires_in === 'number' ? payload.expires_in : DEFAULT_TOKEN_LIFETIME_SECONDS;
  return {
    accessToken: payload.access_token,
    expiresAt: now + lifetime * MILLIS_PER_SECOND - EXPIRY_MARGIN_MS,
  };
}

/** Returns a cached token while it is valid; otherwise requests a new one (client credentials). */
export async function getOAuth2Token(
  auth: OAuth2Auth,
  send: TokenSender,
  cache: TokenCache,
  now: () => number = Date.now,
): Promise<string> {
  const key = oauth2CacheKey(auth);
  const cached = cache.get(key);
  if (cached && cached.expiresAt > now()) return cached.accessToken;

  const token = parseToken(await send(tokenRequest(auth)), now());
  cache.set(key, token);
  return token.accessToken;
}
