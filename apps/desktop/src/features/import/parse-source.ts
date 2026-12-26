import { importCurl } from '../../core/importers/curl';
import { importOpenApi } from '../../core/importers/openapi';
import { importPostmanCollection, importPostmanEnvironment } from '../../core/importers/postman';
import type {
  ImportFailureReason,
  ImportWarning,
  ImportedCollection,
  ImportedEndpoint,
  ImportedEnvironment,
  ImportedFolder,
} from '../../core/importers/types';

export type ImportSource = 'curl' | 'postmanCollection' | 'postmanEnvironment' | 'openapi';

export const IMPORT_SOURCES: ImportSource[] = [
  'curl',
  'postmanCollection',
  'postmanEnvironment',
  'openapi',
];

/** Sources that add to a collection that already exists. */
export function needsTargetCollection(source: ImportSource): boolean {
  return source === 'curl' || source === 'postmanEnvironment';
}

export type ParsedImport =
  | { kind: 'curl'; endpoint: ImportedEndpoint; warnings: ImportWarning[] }
  | { kind: 'collection'; collection: ImportedCollection; warnings: ImportWarning[] }
  | {
      kind: 'environment';
      environment: ImportedEnvironment;
      baseUrlCandidate: string | null;
      warnings: ImportWarning[];
    }
  | { kind: 'failed'; reason: ImportFailureReason };

function parseCurl(text: string, baseUrl: string | null): ParsedImport {
  const outcome = importCurl(text, baseUrl);
  if (!outcome.ok) return { kind: 'failed', reason: outcome.reason };
  return { kind: 'curl', endpoint: outcome.value, warnings: outcome.warnings };
}

function parseCollection(source: ImportSource, text: string): ParsedImport {
  const outcome = source === 'openapi' ? importOpenApi(text) : importPostmanCollection(text);
  if (!outcome.ok) return { kind: 'failed', reason: outcome.reason };
  return { kind: 'collection', collection: outcome.value, warnings: outcome.warnings };
}

function parseEnvironment(text: string): ParsedImport {
  const outcome = importPostmanEnvironment(text);
  if (!outcome.ok) return { kind: 'failed', reason: outcome.reason };
  return {
    kind: 'environment',
    environment: outcome.value.environment,
    baseUrlCandidate: outcome.value.baseUrlCandidate,
    warnings: outcome.warnings,
  };
}

/** Parses what the user pasted. `baseUrl` is the active environment's, used to shorten cURL urls. */
export function parseImport(
  source: ImportSource,
  text: string,
  baseUrl: string | null,
): ParsedImport {
  if (source === 'curl') return parseCurl(text, baseUrl);
  if (source === 'postmanEnvironment') return parseEnvironment(text);
  return parseCollection(source, text);
}

export function countEndpoints(collection: Pick<ImportedFolder, 'endpoints' | 'folders'>): number {
  const inFolders = (folders: ImportedFolder[]): number =>
    folders.reduce(
      (total, folder) => total + folder.endpoints.length + inFolders(folder.folders),
      0,
    );
  return collection.endpoints.length + inFolders(collection.folders);
}
