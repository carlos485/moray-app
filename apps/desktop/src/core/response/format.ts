import type { HttpHeader } from '../request/types';

const BYTES_PER_UNIT = 1024;
const SIZE_UNITS = ['B', 'KB', 'MB', 'GB'];
const MILLIS_PER_SECOND = 1000;
const JSON_INDENT = 2;
const HTTP_INFORMATIONAL_MAX = 199;
const HTTP_SUCCESS_MAX = 299;
const HTTP_REDIRECT_MAX = 399;
const HTTP_CLIENT_ERROR_MAX = 499;

export type StatusClass =
  'informational' | 'success' | 'redirect' | 'client-error' | 'server-error';
export type BodyKind = 'json' | 'text' | 'binary' | 'empty';

export interface TextSegment {
  text: string;
  isMatch: boolean;
}

export function formatSize(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= BYTES_PER_UNIT && unit < SIZE_UNITS.length - 1) {
    value /= BYTES_PER_UNIT;
    unit += 1;
  }
  const rounded = unit === 0 ? String(value) : value.toFixed(1);
  return `${rounded} ${SIZE_UNITS[unit]}`;
}

export function formatDuration(millis: number): string {
  if (millis < MILLIS_PER_SECOND) return `${Math.round(millis)} ms`;
  return `${(millis / MILLIS_PER_SECOND).toFixed(2)} s`;
}

export function statusClass(status: number): StatusClass {
  if (status <= HTTP_INFORMATIONAL_MAX) return 'informational';
  if (status <= HTTP_SUCCESS_MAX) return 'success';
  if (status <= HTTP_REDIRECT_MAX) return 'redirect';
  if (status <= HTTP_CLIENT_ERROR_MAX) return 'client-error';
  return 'server-error';
}

export function contentTypeOf(headers: HttpHeader[]): string | null {
  const header = headers.find((candidate) => candidate.name.toLowerCase() === 'content-type');
  return header ? header.value.split(';')[0].trim().toLowerCase() : null;
}

function isJsonType(contentType: string | null): boolean {
  return contentType !== null && (contentType.endsWith('/json') || contentType.endsWith('+json'));
}

/** `null` body means the backend could not decode it as text, i.e. it is binary. */
export function detectBodyKind(headers: HttpHeader[], bodyText: string | null): BodyKind {
  if (bodyText === null) return 'binary';
  if (bodyText === '') return 'empty';
  return isJsonType(contentTypeOf(headers)) && prettyJson(bodyText) !== null ? 'json' : 'text';
}

export function prettyJson(text: string): string | null {
  try {
    return JSON.stringify(JSON.parse(text), null, JSON_INDENT);
  } catch {
    return null;
  }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Splits `text` so matches of `query` (case-insensitive, literal) can be highlighted. */
export function splitByQuery(text: string, query: string): TextSegment[] {
  if (query === '') return [{ text, isMatch: false }];
  const pattern = new RegExp(`(${escapeRegExp(query)})`, 'gi');
  return text
    .split(pattern)
    .filter((part) => part !== '')
    .map((part) => ({ text: part, isMatch: part.toLowerCase() === query.toLowerCase() }));
}

export function countMatches(text: string, query: string): number {
  return splitByQuery(text, query).filter((segment) => segment.isMatch).length;
}
