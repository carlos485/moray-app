import type { Endpoint } from '../model';
import { extractPathParams } from './url';

const TRIGGER_PATTERN = /\/:([A-Za-z0-9_]*)$/;
const NAME_CHARACTER = /[A-Za-z0-9_]/;
const QUERY_OR_FRAGMENT = /[?#]/;

export interface PathParamTrigger {
  /** Position of the `:`. */
  from: number;
  typed: string;
}

export interface PathParamSuggestion {
  name: string;
  endpointCount: number;
  /** One of the endpoints that use it, to name it when it is the only one. */
  endpointName: string;
}

type NamedEndpoint = Pick<Endpoint, 'url'> & { id: string; name: string };

/** Whether the cursor sits at the end of a `:name` being written at the start of a segment. */
export function pathParamTrigger(url: string, cursor: number): PathParamTrigger | null {
  const before = url.slice(0, cursor);
  const match = TRIGGER_PATTERN.exec(before);
  if (!match || QUERY_OR_FRAGMENT.test(before)) return null;
  if (NAME_CHARACTER.test(url.charAt(cursor))) return null;
  return { from: match.index + 1, typed: match[1] };
}

/** Path params of the other endpoints that start like `typed`, the most used first. */
export function suggestPathParams(
  endpoints: readonly NamedEndpoint[],
  currentId: string,
  url: string,
  { from, typed }: PathParamTrigger,
): PathParamSuggestion[] {
  const elsewhere = url.slice(0, from - 1) + url.slice(from + 1 + typed.length);
  const taken = new Set(extractPathParams(elsewhere));
  const found = new Map<string, PathParamSuggestion>();

  for (const endpoint of endpoints) {
    if (endpoint.id === currentId) continue;
    for (const name of extractPathParams(endpoint.url)) {
      if (taken.has(name) || !name.toLowerCase().startsWith(typed.toLowerCase())) continue;
      const known = found.get(name);
      if (known) known.endpointCount += 1;
      else found.set(name, { name, endpointCount: 1, endpointName: endpoint.name });
    }
  }
  return [...found.values()].sort(
    (a, b) => b.endpointCount - a.endpointCount || a.name.localeCompare(b.name),
  );
}
