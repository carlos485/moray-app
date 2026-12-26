import { isAbsoluteUrl, originOf, stripBaseUrl } from '../url/url';
import type { Variable } from '../variables/types';

/** What a new environment starts with besides its name, color and base URL. */
export enum InitialVariables {
  Empty = 'empty',
  Names = 'names',
  NamesAndValues = 'namesAndValues',
}

export interface RoutedEndpoint {
  id: string;
  url: string;
}

export interface UrlUpdate {
  id: string;
  url: string;
}

export interface RebasePlan {
  /** Endpoints whose URL starts with the base URL: they keep only the path. */
  updates: UrlUpdate[];
  /** Absolute URLs that point elsewhere and stay complete. */
  keptFull: RoutedEndpoint[];
}

/** Which endpoints would store only their path once `baseUrl` becomes the environment's base. */
export function planRebase(endpoints: readonly RoutedEndpoint[], baseUrl: string): RebasePlan {
  const updates: UrlUpdate[] = [];
  const keptFull: RoutedEndpoint[] = [];
  for (const endpoint of endpoints) {
    const stripped = stripBaseUrl(endpoint.url, baseUrl);
    if (stripped.stripped) updates.push({ id: endpoint.id, url: stripped.value });
    else if (isAbsoluteUrl(endpoint.url)) keptFull.push(endpoint);
  }
  return { updates, keptFull };
}

/** Origin of the first endpoint that keeps its full URL, to name it in the hint. */
export function firstKeptOrigin(plan: RebasePlan): string | null {
  for (const endpoint of plan.keptFull) {
    const origin = originOf(endpoint.url);
    if (origin) return origin;
  }
  return null;
}

/**
 * Copies the variables of another environment. Secret and protected variables never travel
 * with their value (SPEC §5): they arrive empty so the user fills them in.
 */
export function copyEnvironmentVariables<Entry extends Variable>(
  sources: readonly Entry[],
  mode: InitialVariables,
  createId: () => string,
): Entry[] {
  if (mode === InitialVariables.Empty) return [];
  return sources.map((source) => {
    const keepsValue =
      mode === InitialVariables.NamesAndValues && !source.isSecret && !source.isProtected;
    return { ...source, id: createId(), value: keepsValue ? source.value : '', sealed: null };
  });
}

export function isEnvironmentNameTaken(existingNames: readonly string[], name: string): boolean {
  const wanted = name.trim().toLowerCase();
  return existingNames.some((existing) => existing.trim().toLowerCase() === wanted);
}
