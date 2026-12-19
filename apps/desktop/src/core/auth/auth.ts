import type { Auth, ConcreteAuth, KeyValue } from '../model';

const AUTHORIZATION_HEADER = 'Authorization';

export type AuthSource = 'endpoint' | 'environment' | 'collection';

export interface EffectiveAuth {
  auth: ConcreteAuth;
  source: AuthSource;
}

export interface AuthChain {
  endpoint: Auth;
  /** `null` means the environment inherits from the collection. */
  environment: Auth | null;
  collection: Auth | null;
}

export interface AppliedAuth {
  headers: KeyValue[];
  query: KeyValue[];
}

export interface ApplyAuthOptions {
  existingHeaders: KeyValue[];
  oauth2Token?: string;
}

function isConcrete(auth: Auth | null): auth is ConcreteAuth {
  return auth !== null && auth.type !== 'inherit';
}

export function resolveEffectiveAuth(chain: AuthChain): EffectiveAuth {
  if (isConcrete(chain.endpoint)) return { auth: chain.endpoint, source: 'endpoint' };
  if (isConcrete(chain.environment)) return { auth: chain.environment, source: 'environment' };
  return {
    auth: isConcrete(chain.collection) ? chain.collection : { type: 'none' },
    source: 'collection',
  };
}

function header(key: string, value: string): KeyValue {
  return { key, value, enabled: true };
}

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return btoa(String.fromCharCode(...bytes));
}

function hasAuthorizationHeader(headers: KeyValue[]): boolean {
  return headers.some(
    (entry) => entry.enabled && entry.key.toLowerCase() === AUTHORIZATION_HEADER.toLowerCase(),
  );
}

function hasHeader(headers: KeyValue[], name: string): boolean {
  return headers.some((entry) => entry.enabled && entry.key.toLowerCase() === name.toLowerCase());
}

function bearerHeader(token: string): KeyValue[] {
  return [header(AUTHORIZATION_HEADER, `Bearer ${token}`)];
}

/** A manual header takes priority over the configured auth (SPEC §7). */
export function applyAuth(auth: ConcreteAuth, options: ApplyAuthOptions): AppliedAuth {
  const none: AppliedAuth = { headers: [], query: [] };
  const { existingHeaders, oauth2Token } = options;

  switch (auth.type) {
    case 'none':
      return none;
    case 'bearer':
      return hasAuthorizationHeader(existingHeaders)
        ? none
        : { headers: bearerHeader(auth.token), query: [] };
    case 'basic':
      return hasAuthorizationHeader(existingHeaders)
        ? none
        : {
            headers: [
              header(
                AUTHORIZATION_HEADER,
                `Basic ${toBase64(`${auth.username}:${auth.password}`)}`,
              ),
            ],
            query: [],
          };
    case 'apikey':
      return applyApiKey(auth, existingHeaders);
    case 'oauth2':
      return oauth2Token && !hasAuthorizationHeader(existingHeaders)
        ? { headers: bearerHeader(oauth2Token), query: [] }
        : none;
  }
}

function applyApiKey(
  auth: Extract<ConcreteAuth, { type: 'apikey' }>,
  existingHeaders: KeyValue[],
): AppliedAuth {
  const entry = { key: auth.key, value: auth.value, enabled: true };
  if (auth.in === 'query') return { headers: [], query: [entry] };
  return { headers: hasHeader(existingHeaders, auth.key) ? [] : [entry], query: [] };
}

export function oauth2CacheKey(auth: Extract<ConcreteAuth, { type: 'oauth2' }>): string {
  return [auth.tokenUrl, auth.clientId, auth.scope ?? ''].join('|');
}
