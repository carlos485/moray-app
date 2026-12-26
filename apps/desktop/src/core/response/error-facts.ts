/** What an error response says about itself, so the advice only states what can be checked. */

import type { HttpHeader } from '../request/types';

export type ErrorFacts =
  | { kind: 'rejected'; fields: string[]; container: string | null }
  | { kind: 'unauthorized'; expired: boolean }
  | { kind: 'notFound' }
  | { kind: 'rateLimited'; retryAfterSeconds: number | null; limit: number | null }
  | {
      kind: 'serverError';
      traceFrame: string | null;
      requestId: { name: string; value: string } | null;
    }
  | { kind: 'unavailable'; gateway: string | null };

/** Retrying cannot be asked to wait longer than this. */
const MAX_RETRY_AFTER_SECONDS = 3600;

const FIELD_CONTAINERS = ['details', 'errors', 'fieldErrors', 'violations'];
const FIELD_NAMES = ['field', 'param', 'property', 'path'];
const REQUEST_ID_HEADERS = ['x-request-id', 'x-correlation-id', 'x-trace-id'];
const GATEWAYS = ['nginx', 'cloudflare', 'envoy', 'apache', 'haproxy', 'traefik'];
/** `at pkg.Class.method(File.java:88)`, skipping the frames of the language and framework. */
const JAVA_FRAME = /\bat (?!java\.|jakarta\.|org\.springframework\.)[\w.$]+\(([\w$]+\.\w+:\d+)\)/;

function headerValue(headers: HttpHeader[], name: string): string | null {
  return headers.find((header) => header.name.toLowerCase() === name)?.value ?? null;
}

function parsedObject(body: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(body);
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
  } catch {
    // Not JSON: the body just has no fields to name.
    return {};
  }
}

function fieldName(entry: unknown): string | null {
  if (typeof entry !== 'object' || entry === null) return null;
  const record = entry as Record<string, unknown>;
  const name = FIELD_NAMES.map((key) => record[key]).find((value) => typeof value === 'string');
  return typeof name === 'string' ? name : null;
}

function rejected(body: string): ErrorFacts {
  const parsed = parsedObject(body);
  for (const container of FIELD_CONTAINERS) {
    const entries = parsed[container];
    if (!Array.isArray(entries)) continue;
    const fields = entries.map(fieldName).filter((name) => name !== null);
    if (fields.length > 0) return { kind: 'rejected', fields, container };
  }
  return { kind: 'rejected', fields: [], container: null };
}

function wholeNumber(text: string | null): number | null {
  return text !== null && /^\d+$/.test(text.trim()) ? Number(text) : null;
}

function rateLimited(headers: HttpHeader[]): ErrorFacts {
  const wait = wholeNumber(headerValue(headers, 'retry-after'));
  return {
    kind: 'rateLimited',
    retryAfterSeconds: wait === null ? null : Math.min(wait, MAX_RETRY_AFTER_SECONDS),
    limit: wholeNumber(headerValue(headers, 'x-ratelimit-limit')),
  };
}

function serverError(headers: HttpHeader[], body: string): ErrorFacts {
  const name = REQUEST_ID_HEADERS.find((candidate) => headerValue(headers, candidate) !== null);
  return {
    kind: 'serverError',
    traceFrame: JAVA_FRAME.exec(body)?.[1] ?? null,
    requestId: name ? { name, value: headerValue(headers, name) ?? '' } : null,
  };
}

function unavailable(headers: HttpHeader[], body: string): ErrorFacts {
  const clues = `${headerValue(headers, 'server') ?? ''} ${body}`.toLowerCase();
  return { kind: 'unavailable', gateway: GATEWAYS.find((name) => clues.includes(name)) ?? null };
}

export function isUnavailable(status: number): boolean {
  return status === 502 || status === 503 || status === 504;
}

export function errorFacts(
  status: number,
  headers: HttpHeader[],
  bodyText: string | null,
): ErrorFacts | null {
  const body = bodyText ?? '';
  if (status === 400 || status === 422) return rejected(body);
  if (status === 401) {
    const challenge = headerValue(headers, 'www-authenticate') ?? '';
    return { kind: 'unauthorized', expired: /expired|expirad/i.test(`${challenge} ${body}`) };
  }
  if (status === 404) return { kind: 'notFound' };
  if (status === 429) return rateLimited(headers);
  if (status === 500) return serverError(headers, body);
  return isUnavailable(status) ? unavailable(headers, body) : null;
}

/** The name of the first `{{variable}}` in a template. */
export function variableIn(template: string): string | null {
  return /\{\{\s*([\w.-]+)\s*\}\}/.exec(template)?.[1] ?? null;
}

/** The endpoint whose post-response script saves `name`. */
export function findSetter<Item extends { postScript?: string }>(
  endpoints: readonly Item[],
  name: string,
): Item | undefined {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const setter = new RegExp(`\\.set\\(\\s*['"\`]${escaped}['"\`]`);
  return endpoints.find((endpoint) => setter.test(endpoint.postScript ?? ''));
}

const TYPED_ID = /\/[\w-]*\d[\w-]{3,}(?=\/|\?|$)/;

/** Whether an id seems typed into the URL instead of coming from a variable. */
export function hasTypedId(url: string): boolean {
  return TYPED_ID.test(url.replace(/^[a-z]+:\/\/[^/]+/i, ''));
}
