import type { PathParam } from '../model';
import { extractPathParams } from './url';

/** Characters that would end the segment or the path if a value carried them. */
const UNSAFE_IN_SEGMENT = /[ /?#]/g;

/** One row per `:name` of the URL, in the order they appear. */
export function pathParamRows(url: string, stored: readonly PathParam[] = []): PathParam[] {
  return extractPathParams(url).map(
    (name) => stored.find((param) => param.name === name) ?? { name, value: '' },
  );
}

export function setPathParam(
  stored: readonly PathParam[] = [],
  name: string,
  patch: Partial<Omit<PathParam, 'name'>>,
): PathParam[] {
  const current = stored.find((param) => param.name === name);
  if (!current) return [...stored, { name, value: '', ...patch }];
  return stored.map((param) => (param === current ? { ...param, ...patch } : param));
}

/** Forgets the values of segments that are no longer in the URL. */
export function prunePathParams(url: string, stored: readonly PathParam[] = []): PathParam[] {
  const names = new Set(extractPathParams(url));
  return stored.filter((param) => names.has(param.name));
}

/** Names whose value is still blank: the request cannot be sent with them. */
export function missingPathParams(url: string, stored: readonly PathParam[] = []): string[] {
  return pathParamRows(url, stored)
    .filter((param) => param.value.trim() === '')
    .map((param) => param.name);
}

export function encodePathValue(value: string): string {
  return value.replace(UNSAFE_IN_SEGMENT, (character) => encodeURIComponent(character));
}
