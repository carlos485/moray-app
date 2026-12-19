import { describe, expect, it } from 'vitest';
import type { Auth, KeyValue } from '../model';
import { applyAuth, oauth2CacheKey, resolveEffectiveAuth } from './auth';

const inherit: Auth = { type: 'inherit' };
const collectionBearer: Auth = { type: 'bearer', token: 'collection' };
const environmentBearer: Auth = { type: 'bearer', token: 'environment' };
const endpointBearer: Auth = { type: 'bearer', token: 'endpoint' };

describe('resolveEffectiveAuth', () => {
  it('should_use_endpoint_auth_when_it_is_not_inherit', () => {
    const result = resolveEffectiveAuth({
      endpoint: endpointBearer,
      environment: environmentBearer,
      collection: collectionBearer,
    });

    expect(result).toEqual({ auth: endpointBearer, source: 'endpoint' });
  });

  it('should_use_none_from_endpoint_instead_of_inheriting', () => {
    const result = resolveEffectiveAuth({
      endpoint: { type: 'none' },
      environment: environmentBearer,
      collection: collectionBearer,
    });

    expect(result).toEqual({ auth: { type: 'none' }, source: 'endpoint' });
  });

  it('should_use_environment_auth_when_endpoint_inherits', () => {
    const result = resolveEffectiveAuth({
      endpoint: inherit,
      environment: environmentBearer,
      collection: collectionBearer,
    });

    expect(result).toEqual({ auth: environmentBearer, source: 'environment' });
  });

  it.each([null, inherit])(
    'should_fall_back_to_collection_when_environment_is_%j',
    (environment) => {
      const result = resolveEffectiveAuth({
        endpoint: inherit,
        environment,
        collection: collectionBearer,
      });

      expect(result).toEqual({ auth: collectionBearer, source: 'collection' });
    },
  );

  it('should_resolve_to_none_when_nothing_defines_auth', () => {
    const result = resolveEffectiveAuth({ endpoint: inherit, environment: null, collection: null });

    expect(result).toEqual({ auth: { type: 'none' }, source: 'collection' });
  });
});

describe('applyAuth', () => {
  const noHeaders: KeyValue[] = [];

  it('should_add_bearer_authorization_header', () => {
    const applied = applyAuth({ type: 'bearer', token: 'abc' }, { existingHeaders: noHeaders });

    expect(applied.headers).toEqual([{ key: 'Authorization', value: 'Bearer abc', enabled: true }]);
  });

  it('should_encode_basic_credentials_as_utf8_base64', () => {
    const applied = applyAuth(
      { type: 'basic', username: 'user', password: 'pässword' },
      { existingHeaders: noHeaders },
    );

    expect(applied.headers[0].value).toBe('Basic dXNlcjpww6Rzc3dvcmQ=');
  });

  it('should_keep_manual_authorization_header_over_configured_auth', () => {
    const manual: KeyValue[] = [{ key: 'authorization', value: 'Custom x', enabled: true }];

    const applied = applyAuth({ type: 'bearer', token: 'abc' }, { existingHeaders: manual });

    expect(applied).toEqual({ headers: [], query: [] });
  });

  it('should_ignore_disabled_manual_authorization_header', () => {
    const manual: KeyValue[] = [{ key: 'Authorization', value: 'Custom x', enabled: false }];

    const applied = applyAuth({ type: 'bearer', token: 'abc' }, { existingHeaders: manual });

    expect(applied.headers).toHaveLength(1);
  });

  it('should_place_api_key_in_header_or_query', () => {
    const inHeader = applyAuth(
      { type: 'apikey', key: 'X-Key', value: 'v', in: 'header' },
      { existingHeaders: noHeaders },
    );
    const inQuery = applyAuth(
      { type: 'apikey', key: 'api_key', value: 'v', in: 'query' },
      { existingHeaders: noHeaders },
    );

    expect(inHeader.headers).toEqual([{ key: 'X-Key', value: 'v', enabled: true }]);
    expect(inQuery.query).toEqual([{ key: 'api_key', value: 'v', enabled: true }]);
  });

  it('should_add_bearer_from_oauth2_token_only_when_available', () => {
    const oauth = {
      type: 'oauth2',
      tokenUrl: 'https://t',
      clientId: 'id',
      clientSecret: 's',
    } as const;

    expect(applyAuth(oauth, { existingHeaders: noHeaders }).headers).toEqual([]);
    expect(
      applyAuth(oauth, { existingHeaders: noHeaders, oauth2Token: 'tok' }).headers[0].value,
    ).toBe('Bearer tok');
  });

  it('should_add_nothing_when_auth_is_none', () => {
    expect(applyAuth({ type: 'none' }, { existingHeaders: noHeaders })).toEqual({
      headers: [],
      query: [],
    });
  });
});

describe('oauth2CacheKey', () => {
  it('should_depend_on_token_url_client_id_and_scope_only', () => {
    const base = { type: 'oauth2', tokenUrl: 'u', clientId: 'c', clientSecret: 'a' } as const;

    expect(oauth2CacheKey(base)).toBe(oauth2CacheKey({ ...base, clientSecret: 'b' }));
    expect(oauth2CacheKey(base)).not.toBe(oauth2CacheKey({ ...base, scope: 'read' }));
  });
});
