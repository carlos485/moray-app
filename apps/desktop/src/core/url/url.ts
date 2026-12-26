import type { KeyValue } from '../model';

const ABSOLUTE_URL_PATTERN = /^[a-z][a-z0-9+.-]*:\/\//i;
const ORIGIN_PATTERN = /^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i;
const PATH_PARAM_PATTERN = /\/:([A-Za-z_][A-Za-z0-9_]*)/g;
const TRAILING_SLASHES_PATTERN = /\/+$/;
const LEADING_SLASHES_PATTERN = /^\/+/;

export type ResolvedUrl =
  { ok: true; url: string } | { ok: false; reason: 'relative-without-base' };

export interface StrippedUrl {
  value: string;
  stripped: boolean;
}

export function isAbsoluteUrl(url: string): boolean {
  return ABSOLUTE_URL_PATTERN.test(url.trim());
}

/** `https://host:port` of an absolute URL, or `null` for anything else. */
export function originOf(url: string): string | null {
  return ORIGIN_PATTERN.exec(url.trim())?.[0] ?? null;
}

export function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(TRAILING_SLASHES_PATTERN, '');
}

export function joinBaseAndPath(baseUrl: string, path: string): string {
  const base = normalizeBaseUrl(baseUrl);
  const relative = path.trim().replace(LEADING_SLASHES_PATTERN, '');
  return relative === '' ? base : `${base}/${relative}`;
}

/** Expects `url` and `baseUrl` with variables already interpolated. */
export function resolveRequestUrl(url: string, baseUrl: string | null): ResolvedUrl {
  const trimmed = url.trim();
  if (isAbsoluteUrl(trimmed)) return { ok: true, url: trimmed };
  const base = baseUrl ? normalizeBaseUrl(baseUrl) : '';
  if (base === '') return { ok: false, reason: 'relative-without-base' };
  return { ok: true, url: joinBaseAndPath(base, trimmed) };
}

export function stripBaseUrl(input: string, baseUrl: string | null): StrippedUrl {
  const base = baseUrl ? normalizeBaseUrl(baseUrl) : '';
  const startsWithBase = base !== '' && input.toLowerCase().startsWith(base.toLowerCase());
  if (!startsWithBase) return { value: input, stripped: false };

  const rest = input.slice(base.length);
  if (rest !== '' && !/^[/?#]/.test(rest)) return { value: input, stripped: false };
  return { value: rest.startsWith('/') ? rest : `/${rest}`, stripped: true };
}

/** True when the typed URL will be prefixed by the base URL, false when it bypasses it. */
export function usesBaseUrl(url: string, baseUrl: string | null): boolean {
  return normalizeBaseUrl(baseUrl ?? '') !== '' && !isAbsoluteUrl(url);
}

function splitQuery(url: string): { path: string; query: string | null } {
  const hashIndex = url.indexOf('#');
  const withoutHash = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const queryIndex = withoutHash.indexOf('?');
  return queryIndex === -1
    ? { path: withoutHash, query: null }
    : { path: withoutHash.slice(0, queryIndex), query: withoutHash.slice(queryIndex + 1) };
}

export function parseQuery(url: string): KeyValue[] {
  const { query } = splitQuery(url);
  if (!query) return [];
  return query
    .split('&')
    .filter((pair) => pair !== '')
    .map((pair) => {
      const separator = pair.indexOf('=');
      return separator === -1
        ? { key: pair, value: '', enabled: true }
        : { key: pair.slice(0, separator), value: pair.slice(separator + 1), enabled: true };
    });
}

function serializeQuery(params: KeyValue[]): string {
  return params
    .filter((param) => param.enabled)
    .map((param) => (param.value === '' ? param.key : `${param.key}=${param.value}`))
    .join('&');
}

/** Rewrites the query string of `url` from the enabled params. Disabled params never reach the URL. */
export function applyParamsToUrl(url: string, params: KeyValue[]): string {
  const { path } = splitQuery(url);
  const query = serializeQuery(params);
  return query === '' ? path : `${path}?${query}`;
}

/**
 * Rebuilds the params list after the URL was edited: enabled params follow the query
 * in order, disabled params keep their position.
 */
export function applyUrlToParams(url: string, current: KeyValue[]): KeyValue[] {
  const fromUrl = parseQuery(url);
  let cursor = 0;
  const merged: KeyValue[] = [];
  for (const param of current) {
    if (!param.enabled) {
      merged.push(param);
    } else if (cursor < fromUrl.length) {
      merged.push({ ...param, ...fromUrl[cursor] });
      cursor += 1;
    }
  }
  return [...merged, ...fromUrl.slice(cursor)];
}

function pathOnly(url: string): string {
  const { path } = splitQuery(url);
  return path.replace(ORIGIN_PATTERN, '');
}

/** Where each `:name` sits in a URL, query and fragment excluded. */
export function findPathParams(url: string): { from: number; to: number }[] {
  const { path } = splitQuery(url);
  const originLength = ORIGIN_PATTERN.exec(path)?.[0].length ?? 0;
  return [...path.slice(originLength).matchAll(PATH_PARAM_PATTERN)].map((match) => ({
    // The match starts at the slash, which is not part of the name.
    from: originLength + match.index + 1,
    to: originLength + match.index + match[0].length,
  }));
}

export function extractPathParams(url: string): string[] {
  const names = new Set<string>();
  for (const match of pathOnly(url).matchAll(PATH_PARAM_PATTERN)) {
    names.add(match[1]);
  }
  return [...names];
}

export function applyPathParams(url: string, values: Record<string, string>): string {
  const { path, query } = splitQuery(url);
  const origin = ORIGIN_PATTERN.exec(path)?.[0] ?? '';
  const replaced = path
    .slice(origin.length)
    .replace(PATH_PARAM_PATTERN, (segment, name: string) =>
      values[name] ? `/${values[name]}` : segment,
    );
  return query === null ? `${origin}${replaced}` : `${origin}${replaced}?${query}`;
}
