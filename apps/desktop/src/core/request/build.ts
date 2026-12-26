import { applyAuth, resolveEffectiveAuth } from '../auth/auth';
import type { Body, ConcreteAuth, Endpoint, KeyValue } from '../model';
import { encodePathValue } from '../url/path-params';
import { applyPathParams, resolveRequestUrl } from '../url/url';
import { encodeFormComponent } from '../vault/markers';
import { interpolate } from '../variables/resolve';
import type { BuildRequestInput, BuildRequestResult, HttpBody, HttpHeader } from './types';

const CONTENT_TYPE = 'content-type';
const CONTENT_TYPE_JSON = 'application/json';
const CONTENT_TYPE_TEXT = 'text/plain';
const CONTENT_TYPE_URLENCODED = 'application/x-www-form-urlencoded';

type Interpolator = (template: string) => string;

function createInterpolator(input: BuildRequestInput): {
  apply: Interpolator;
  unresolved: () => string[];
} {
  const unresolved = new Set<string>();
  const apply: Interpolator = (template) => {
    const result = interpolate(template, input.variables, input.dynamic);
    result.unresolved.forEach((name) => unresolved.add(name));
    return result.text;
  };
  return { apply, unresolved: () => [...unresolved] };
}

function interpolateEntries(entries: KeyValue[], apply: Interpolator): KeyValue[] {
  return entries
    .filter((entry) => entry.enabled)
    .map((entry) => ({ ...entry, key: apply(entry.key), value: apply(entry.value) }));
}

function interpolateAuth(auth: ConcreteAuth, apply: Interpolator): ConcreteAuth {
  switch (auth.type) {
    case 'none':
      return auth;
    case 'bearer':
      return { ...auth, token: apply(auth.token) };
    case 'basic':
      return { ...auth, username: apply(auth.username), password: apply(auth.password) };
    case 'apikey':
      return { ...auth, key: apply(auth.key), value: apply(auth.value) };
    case 'oauth2':
      return {
        ...auth,
        tokenUrl: apply(auth.tokenUrl),
        clientId: apply(auth.clientId),
        clientSecret: apply(auth.clientSecret),
        scope: auth.scope === undefined ? undefined : apply(auth.scope),
      };
  }
}

function encodeForm(fields: KeyValue[]): string {
  return fields
    .map((field) => `${encodeFormComponent(field.key)}=${encodeFormComponent(field.value)}`)
    .join('&');
}

function hasContentType(headers: KeyValue[]): boolean {
  return headers.some((header) => header.key.toLowerCase() === CONTENT_TYPE);
}

function buildBody(
  body: Body,
  apply: Interpolator,
): { body: HttpBody; defaultContentType: string | null } {
  switch (body.type) {
    case 'none':
      return { body: { type: 'none' }, defaultContentType: null };
    case 'json':
      return {
        body: { type: 'raw', content: apply(body.content) },
        defaultContentType: CONTENT_TYPE_JSON,
      };
    case 'text':
      return {
        body: { type: 'raw', content: apply(body.content) },
        defaultContentType: CONTENT_TYPE_TEXT,
      };
    case 'urlencoded':
      return {
        body: { type: 'raw', content: encodeForm(interpolateEntries(body.fields, apply)) },
        defaultContentType: CONTENT_TYPE_URLENCODED,
      };
    case 'form':
      return {
        body: {
          type: 'form',
          fields: body.fields
            .filter((field) => field.enabled)
            .map((field) => ({
              name: apply(field.key),
              kind: field.kind,
              value: apply(field.value),
              filePath: field.filePath,
            })),
        },
        defaultContentType: null,
      };
  }
}

/** The URL with its variables resolved and each `:name` replaced by its value. */
function buildPath(endpoint: Endpoint, apply: Interpolator): string {
  const values = Object.fromEntries(
    (endpoint.pathParams ?? []).map(({ name, value }) => [name, encodePathValue(apply(value))]),
  );
  return applyPathParams(apply(endpoint.url), values);
}

function appendQuery(url: string, query: KeyValue[]): string {
  if (query.length === 0) return url;
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}${encodeForm(query)}`;
}

function toHttpHeaders(headers: KeyValue[]): HttpHeader[] {
  return headers.map((header) => ({ name: header.key, value: header.value }));
}

function resolveAuthFor(input: BuildRequestInput, apply: Interpolator): ConcreteAuth {
  const { endpoint } = input;
  const { auth } = resolveEffectiveAuth({
    endpoint: endpoint.auth,
    environment: input.environmentAuth,
    collection: input.collectionAuth,
  });
  return interpolateAuth(auth, apply);
}

/**
 * The endpoint `url` already carries the enabled query params (kept in sync by `core/url`),
 * so the params list is not appended again here.
 */
export function buildRequest(input: BuildRequestInput): BuildRequestResult {
  const { apply, unresolved } = createInterpolator(input);
  const endpoint: Endpoint = input.endpoint;

  const baseUrl = input.baseUrl === null ? null : apply(input.baseUrl);
  const resolvedUrl = resolveRequestUrl(buildPath(endpoint, apply), baseUrl);
  if (!resolvedUrl.ok) {
    return { ok: false, reason: resolvedUrl.reason, unresolved: unresolved() };
  }

  const manualHeaders = interpolateEntries(endpoint.headers, apply);
  const applied = applyAuth(resolveAuthFor(input, apply), {
    existingHeaders: manualHeaders,
    oauth2Token: input.oauth2Token,
  });
  const built = buildBody(endpoint.body, apply);
  const headers = [...manualHeaders, ...applied.headers];
  if (built.defaultContentType && !hasContentType(headers)) {
    headers.push({ key: 'Content-Type', value: built.defaultContentType, enabled: true });
  }

  return {
    ok: true,
    request: {
      method: endpoint.method,
      url: appendQuery(resolvedUrl.url, applied.query),
      headers: toHttpHeaders(headers),
      body: built.body,
    },
    unresolved: unresolved(),
  };
}
