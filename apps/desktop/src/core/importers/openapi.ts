import { parse as parseYaml } from 'yaml';
import { HttpMethod } from '../model';
import { isAbsoluteUrl, normalizeBaseUrl } from '../url/url';
import { asDescription, asRecord, asString, type JsonRecord } from './json-guards';
import { readOperation } from './openapi-operation';
import { readSecurity } from './openapi-security';
import {
  importFailed,
  importSucceeded,
  type ImportOutcome,
  type ImportedCollection,
  type ImportedEndpoint,
  type ImportedEnvironment,
  type ImportedFolder,
} from './types';

const METHODS = [
  HttpMethod.Get,
  HttpMethod.Put,
  HttpMethod.Post,
  HttpMethod.Delete,
  HttpMethod.Options,
  HttpMethod.Head,
  HttpMethod.Patch,
];
const DEFAULT_COLLECTION_NAME = 'OpenAPI';
const DEFAULT_ENVIRONMENT_NAME = 'Servidor';
const DEFAULT_SCHEME = 'https';
const SERVER_VARIABLE = /\{([^}]+)\}/g;

function parseDocument(text: string): ImportOutcome<JsonRecord> {
  if (text.trim() === '') return importFailed('empty');
  try {
    const document = asRecord(parseYaml(text));
    return document ? importSucceeded(document) : importFailed('invalid-document');
  } catch {
    return importFailed('invalid-document');
  }
}

type Flavor = 'openapi3' | 'swagger2' | 'unsupported' | 'unknown';

function flavorOf(document: JsonRecord): Flavor {
  const openapi = asString(document.openapi);
  const swagger = asString(document.swagger);
  if (openapi !== '') return openapi.startsWith('3.') ? 'openapi3' : 'unsupported';
  if (swagger !== '') return swagger === '2.0' ? 'swagger2' : 'unsupported';
  return 'unknown';
}

/** The first server, with its `{variables}` replaced by their defaults. */
function openApi3BaseUrl(document: JsonRecord): { url: string | null; description: string } {
  const server = asRecord(Array.isArray(document.servers) ? document.servers[0] : null);
  const variables = asRecord(server?.variables) ?? {};
  const url = asString(server?.url).replace(SERVER_VARIABLE, (_match, name: string) =>
    asString(asRecord(variables[name])?.default),
  );
  return {
    url: isAbsoluteUrl(url) ? normalizeBaseUrl(url) : null,
    description: asString(server?.description),
  };
}

function swagger2BaseUrl(document: JsonRecord): { url: string | null; description: string } {
  const host = asString(document.host);
  if (host === '') return { url: null, description: '' };
  const scheme =
    asString(Array.isArray(document.schemes) ? document.schemes[0] : '') || DEFAULT_SCHEME;
  return {
    url: normalizeBaseUrl(`${scheme}://${host}${asString(document.basePath)}`),
    description: '',
  };
}

function toEnvironment(base: { url: string | null; description: string }): ImportedEnvironment[] {
  return base.url === null
    ? []
    : [{ name: base.description || DEFAULT_ENVIRONMENT_NAME, baseUrl: base.url, variables: [] }];
}

interface Grouped {
  endpoints: ImportedEndpoint[];
  folders: ImportedFolder[];
}

/** One folder per tag (the operation's first), in order of appearance; untagged ones stay at the root. */
function groupByTag(document: JsonRecord, isSwagger2: boolean): Grouped {
  const grouped: Grouped = { endpoints: [], folders: [] };
  const folderByTag = new Map<string, ImportedFolder>();
  for (const [path, item] of Object.entries(asRecord(document.paths) ?? {})) {
    const pathItem = asRecord(item);
    if (!pathItem) continue;
    for (const method of METHODS) {
      const operation = asRecord(pathItem[method.toLowerCase()]);
      if (!operation) continue;
      const endpoint = readOperation({ document, path, method, pathItem, operation, isSwagger2 });
      const tag = asString(Array.isArray(operation.tags) ? operation.tags[0] : '');
      if (tag === '') {
        grouped.endpoints.push(endpoint);
        continue;
      }
      let folder = folderByTag.get(tag);
      if (!folder) {
        folder = { name: tag, folders: [], endpoints: [] };
        folderByTag.set(tag, folder);
        grouped.folders.push(folder);
      }
      folder.endpoints.push(endpoint);
    }
  }
  return grouped;
}

/** OpenAPI 3 and Swagger 2, as JSON or YAML (SPEC §13). */
export function importOpenApi(text: string): ImportOutcome<ImportedCollection> {
  const parsed = parseDocument(text);
  if (!parsed.ok) return parsed;
  const document = parsed.value;
  const flavor = flavorOf(document);
  if (flavor === 'unsupported') return importFailed('unsupported-version');
  if (flavor === 'unknown') return importFailed('invalid-document');

  const isSwagger2 = flavor === 'swagger2';
  const info = asRecord(document.info);
  const security = readSecurity(document);
  const grouped = groupByTag(document, isSwagger2);

  return importSucceeded(
    {
      name: asString(info?.title) || DEFAULT_COLLECTION_NAME,
      description: asDescription(info?.description),
      auth: security.auth,
      endpoints: grouped.endpoints,
      folders: grouped.folders,
      variables: security.variables,
      environments: toEnvironment(
        isSwagger2 ? swagger2BaseUrl(document) : openApi3BaseUrl(document),
      ),
    },
    security.warnings,
  );
}
