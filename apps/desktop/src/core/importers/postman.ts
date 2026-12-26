import type { Auth } from '../model';
import { isValidVariableName } from '../variables/collisions';
import { looksLikeSecretName } from '../variables/secret-name';
import {
  asArray,
  asDescription,
  asRecord,
  asString,
  parseJson,
  type JsonRecord,
} from './json-guards';
import { readAuth, readEndpoint } from './postman-request';
import {
  importFailed,
  importSucceeded,
  type ImportOutcome,
  type ImportWarning,
  type ImportedCollection,
  type ImportedEnvironment,
  type ImportedFolder,
  type ImportedVariable,
} from './types';

const SUPPORTED_SCHEMA = /\/v2\.[01]\b/;
const DEFAULT_COLLECTION_NAME = 'Postman';
const DEFAULT_FOLDER_NAME = 'Carpeta';
const DEFAULT_ENVIRONMENT_NAME = 'Postman';
const BASE_URL_NAMES = ['baseurl', 'base_url', 'host'];
const SECRET_TYPE = 'secret';

interface Walked {
  folders: ImportedFolder[];
  endpoints: ImportedCollection['endpoints'];
  warnings: ImportWarning[];
}

function isFolder(item: JsonRecord): boolean {
  return Array.isArray(item.item);
}

function walkItems(items: unknown[], inheritedAuth: Auth | null): Walked {
  const walked: Walked = { folders: [], endpoints: [], warnings: [] };
  for (const entry of items) {
    const item = asRecord(entry);
    if (!item) continue;
    if (isFolder(item)) {
      const folderAuth = readAuth(item.auth);
      if (folderAuth.unsupportedType) {
        walked.warnings.push({
          kind: 'unsupported-auth',
          where: asString(item.name),
          type: folderAuth.unsupportedType,
        });
      }
      const inner = walkItems(asArray(item.item), folderAuth.auth ?? inheritedAuth);
      walked.folders.push({
        name: asString(item.name) || DEFAULT_FOLDER_NAME,
        folders: inner.folders,
        endpoints: inner.endpoints,
      });
      walked.warnings.push(...inner.warnings);
    } else {
      const { endpoint, warnings } = readEndpoint(item, inheritedAuth);
      walked.endpoints.push(endpoint);
      walked.warnings.push(...warnings);
    }
  }
  return walked;
}

function toVariable(entry: unknown): ImportedVariable | null {
  const record = asRecord(entry);
  const key = asString(record?.key);
  if (!record || key === '') return null;
  return {
    key,
    value: asString(record.value),
    isSecret: asString(record.type) === SECRET_TYPE || looksLikeSecretName(key),
    enabled: record.disabled !== true && record.enabled !== false,
  };
}

function toVariables(entries: unknown): ImportedVariable[] {
  return asArray(entries)
    .map(toVariable)
    .filter((variable): variable is ImportedVariable => variable !== null);
}

/** Postman collection v2.0 / v2.1. `pm.*` scripts are not converted: they come back as warnings. */
export function importPostmanCollection(text: string): ImportOutcome<ImportedCollection> {
  const parsed = parseJson(text);
  if (!parsed.ok) return parsed;
  const root = asRecord(parsed.value);
  const info = asRecord(root?.info);
  if (!root || !info || !Array.isArray(root.item)) return importFailed('invalid-document');
  const schema = asString(info.schema);
  if (schema !== '' && !SUPPORTED_SCHEMA.test(schema)) return importFailed('unsupported-version');

  const rootAuth = readAuth(root.auth);
  const walked = walkItems(root.item, null);
  const warnings = [...walked.warnings];
  if (rootAuth.unsupportedType) {
    warnings.push({
      kind: 'unsupported-auth',
      where: 'collection',
      type: rootAuth.unsupportedType,
    });
  }

  return importSucceeded(
    {
      name: asString(info.name) || DEFAULT_COLLECTION_NAME,
      description: asDescription(info.description),
      auth: rootAuth.auth ?? { type: 'none' },
      endpoints: walked.endpoints,
      folders: walked.folders,
      variables: toVariables(root.variable),
      environments: [],
    },
    warnings,
  );
}

export interface ImportedPostmanEnvironment {
  environment: ImportedEnvironment;
  /** A `baseUrl`, `base_url` or `host` value the user may adopt as the base URL (SPEC §13). */
  baseUrlCandidate: string | null;
}

function findBaseUrlCandidate(variables: ImportedVariable[]): string | null {
  const match = variables.find(
    (variable) => BASE_URL_NAMES.includes(variable.key.toLowerCase()) && variable.value !== '',
  );
  return match?.value ?? null;
}

/** An environment file imports into a chosen collection; the base URL is offered, never forced. */
export function importPostmanEnvironment(text: string): ImportOutcome<ImportedPostmanEnvironment> {
  const parsed = parseJson(text);
  if (!parsed.ok) return parsed;
  const root = asRecord(parsed.value);
  if (!root || !Array.isArray(root.values)) return importFailed('invalid-document');

  const variables = toVariables(root.values);
  return importSucceeded({
    environment: {
      name: asString(root.name) || DEFAULT_ENVIRONMENT_NAME,
      baseUrl: null,
      variables,
    },
    baseUrlCandidate: findBaseUrlCandidate(variables),
  });
}

export function withBaseUrl(
  environment: ImportedEnvironment,
  baseUrl: string,
): ImportedEnvironment {
  return { ...environment, baseUrl };
}

/**
 * The variables a Postman environment or collection file declares, without their values: the
 * user fills them in. Names that are invalid or already defined are left out.
 */
export function readPostmanVariableNames(
  text: string,
  existingNames: readonly string[],
): ImportOutcome<ImportedVariable[]> {
  const parsed = parseJson(text);
  if (!parsed.ok) return parsed;
  const root = asRecord(parsed.value);
  const entries = root?.values ?? root?.variable;
  if (!Array.isArray(entries)) return importFailed('invalid-document');

  const taken = new Set(existingNames);
  const variables = toVariables(entries).filter((variable) => {
    if (!isValidVariableName(variable.key) || taken.has(variable.key)) return false;
    taken.add(variable.key);
    return true;
  });
  return importSucceeded(variables.map((variable) => ({ ...variable, value: '' })));
}
