import { HttpMethod, type Endpoint, type KeyValue } from '../model';
import { applyUrlToParams } from '../url/url';
import type { ScriptRequest } from './types';

/** The text a script sees as the body: only JSON and text bodies have one. */
function bodyText(endpoint: Endpoint): string | null {
  const { body } = endpoint;
  return body.type === 'json' || body.type === 'text' ? body.content : null;
}

export function toScriptRequest(endpoint: Endpoint): ScriptRequest {
  const headers: Record<string, string> = {};
  endpoint.headers
    .filter((header) => header.enabled && header.key.trim() !== '')
    .forEach((header) => {
      headers[header.key] = header.value;
    });
  return { url: endpoint.url, method: endpoint.method, headers, body: bodyText(endpoint) };
}

function lookup(headers: Record<string, string>, name: string): string | undefined {
  const key = Object.keys(headers).find(
    (candidate) => candidate.toLowerCase() === name.toLowerCase(),
  );
  return key === undefined ? undefined : headers[key];
}

/** Keeps the order and casing of the headers that survive; disabled ones are left alone. */
function mergeHeaders(original: KeyValue[], edited: Record<string, string>): KeyValue[] {
  const kept = original.flatMap((header) => {
    if (!header.enabled) return [header];
    const value = lookup(edited, header.key);
    return value === undefined ? [] : [{ ...header, value: String(value) }];
  });
  const known = new Set(original.map((header) => header.key.toLowerCase()));
  const added = Object.entries(edited)
    .filter(([name]) => !known.has(name.toLowerCase()))
    .map(([key, value]) => ({ key, value: String(value), enabled: true }));
  return [...kept, ...added];
}

function looksLikeJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

function withBody(endpoint: Endpoint, text: string | null): Endpoint['body'] {
  if (text === null) return { type: 'none' };
  const { body } = endpoint;
  if (body.type === 'json' || body.type === 'text') return { ...body, content: text };
  return { type: looksLikeJson(text) ? 'json' : 'text', content: text };
}

function toMethod(method: string, invalidMethodMessage: string): HttpMethod {
  const upper = method.toUpperCase();
  if (!(Object.values(HttpMethod) as string[]).includes(upper)) {
    throw new Error(invalidMethodMessage.replace('{method}', method));
  }
  return upper as HttpMethod;
}

/**
 * Applies what a pre-script changed to a copy of the endpoint, for this send only. The stored
 * endpoint is never touched. `invalidMethodMessage` has a `{method}` placeholder.
 */
export function applyRequestChanges<Edited extends Endpoint>(
  endpoint: Edited,
  request: ScriptRequest,
  invalidMethodMessage: string,
): Edited {
  const original = toScriptRequest(endpoint);
  const bodyChanged = request.body !== original.body;
  return {
    ...endpoint,
    method: toMethod(request.method, invalidMethodMessage),
    url: request.url,
    params: applyUrlToParams(request.url, endpoint.params),
    headers: mergeHeaders(endpoint.headers, request.headers),
    body: bodyChanged ? withBody(endpoint, request.body) : endpoint.body,
  };
}
