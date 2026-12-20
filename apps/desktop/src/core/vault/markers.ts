import type { HttpRequestSpec } from '../request/types';

export const PROTECTED_MASK = '••••';

const MARKER_PATTERN = /⟦(protected|base64):([^⟧]*)⟧/g;
const URL_ENCODED_SUFFIX = '#url';
const QUERY_SEPARATOR = '?';
const PARAM_SEPARATOR = '&';
const PROTECTED_KIND = 'protected';

/**
 * A protected variable travels through the webview only as this opaque marker. Rust swaps it
 * for the decrypted value just before sending (SPEC §8.1).
 */
export function protectedMarker(variableId: string): string {
  return `⟦${PROTECTED_KIND}:${variableId}⟧`;
}

function toBase64(text: string): string {
  return btoa(String.fromCharCode(...new TextEncoder().encode(text)));
}

function fromBase64(encoded: string): string | null {
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0)));
  } catch {
    return null;
  }
}

function variableIdOf(content: string): string {
  return content.endsWith(URL_ENCODED_SUFFIX)
    ? content.slice(0, -URL_ENCODED_SUFFIX.length)
    : content;
}

export function containsProtectedMarker(text: string): boolean {
  return new RegExp(MARKER_PATTERN).test(text);
}

/** Variable ids a template refers to, including those inside a base64 marker. */
export function protectedIdsIn(text: string): string[] {
  const ids = new Set<string>();
  for (const [, kind, content] of text.matchAll(MARKER_PATTERN)) {
    if (kind === PROTECTED_KIND) {
      ids.add(variableIdOf(content));
      continue;
    }
    const inner = fromBase64(content);
    if (inner !== null) protectedIdsIn(inner).forEach((id) => ids.add(id));
  }
  return [...ids];
}

/**
 * `encodeURIComponent` for form parts that keeps markers intact and tags them so Rust
 * percent-encodes the secret itself when it substitutes it.
 */
export function encodeFormComponent(text: string): string {
  let encoded = '';
  let lastIndex = 0;
  for (const match of text.matchAll(MARKER_PATTERN)) {
    encoded += encodeURIComponent(text.slice(lastIndex, match.index));
    encoded +=
      match[1] === PROTECTED_KIND ? `⟦protected:${match[2]}${URL_ENCODED_SUFFIX}⟧` : match[0];
    lastIndex = match.index + match[0].length;
  }
  return encoded + encodeURIComponent(text.slice(lastIndex));
}

/**
 * Base64 of a credential template. With protected markers inside it cannot be computed here,
 * so it is deferred to Rust, which encodes it after substituting the values.
 */
export function base64OfTemplate(template: string): string {
  const encoded = toBase64(template);
  return containsProtectedMarker(template) ? `⟦base64:${encoded}⟧` : encoded;
}

/** Hides only the markers: for free text such as a raw body. */
export function maskText(text: string): string {
  return text.replace(MARKER_PATTERN, PROTECTED_MASK);
}

/** A header, param or form field whose template uses a protected variable is hidden whole. */
export function maskField(text: string): string {
  return containsProtectedMarker(text) ? PROTECTED_MASK : text;
}

function maskParam(param: string): string {
  const separator = param.indexOf('=');
  if (separator < 0 || !containsProtectedMarker(param)) return param;
  return `${maskField(param.slice(0, separator))}=${PROTECTED_MASK}`;
}

export function maskUrl(url: string): string {
  const queryStart = url.indexOf(QUERY_SEPARATOR);
  if (queryStart < 0) return maskText(url);
  const query = url
    .slice(queryStart + 1)
    .split(PARAM_SEPARATOR)
    .map(maskParam)
    .join(PARAM_SEPARATOR);
  return `${maskText(url.slice(0, queryStart))}${QUERY_SEPARATOR}${query}`;
}

function mapRequestText(
  request: HttpRequestSpec,
  mapUrl: (url: string) => string,
  mapField: (text: string) => string,
  mapFree: (text: string) => string,
): HttpRequestSpec {
  const { body } = request;
  return {
    ...request,
    url: mapUrl(request.url),
    headers: request.headers.map((header) => ({
      name: header.name,
      value: mapField(header.value),
    })),
    body:
      body.type === 'raw'
        ? { type: 'raw', content: mapFree(body.content) }
        : body.type === 'form'
          ? {
              type: 'form',
              fields: body.fields.map((field) => ({
                ...field,
                name: mapField(field.name),
                value: mapField(field.value),
              })),
            }
          : body,
  };
}

/** What the UI may show or copy: no marker, and so no hint of a protected value. */
export function maskRequest(request: HttpRequestSpec): HttpRequestSpec {
  return mapRequestText(request, maskUrl, maskField, maskText);
}

export function protectedIdsInRequest(request: HttpRequestSpec): string[] {
  const texts = [request.url, ...request.headers.map((header) => header.value)];
  if (request.body.type === 'raw') texts.push(request.body.content);
  if (request.body.type === 'form') {
    request.body.fields.forEach((field) => texts.push(field.name, field.value));
  }
  return [...new Set(texts.flatMap(protectedIdsIn))];
}

/** Substitutes plaintext for markers; only for an explicit "copy with values" while unlocked. */
function revealMarkers(text: string, values: ReadonlyMap<string, string>): string {
  return text.replace(MARKER_PATTERN, (marker: string, kind: string, content: string) => {
    if (kind !== PROTECTED_KIND) {
      const inner = fromBase64(content);
      return inner === null ? marker : toBase64(revealMarkers(inner, values));
    }
    const value = values.get(variableIdOf(content));
    if (value === undefined) return marker;
    return content.endsWith(URL_ENCODED_SUFFIX) ? encodeURIComponent(value) : value;
  });
}

export function revealRequest(
  request: HttpRequestSpec,
  values: ReadonlyMap<string, string>,
): HttpRequestSpec {
  const reveal = (text: string) => revealMarkers(text, values);
  return mapRequestText(request, reveal, reveal, reveal);
}
