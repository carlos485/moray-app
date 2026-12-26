import {
  HttpMethod,
  type Auth,
  type Body,
  type FormField,
  type KeyValue,
  type PathParam,
} from '../model';
import { applyParamsToUrl, parseQuery } from '../url/url';
import { asArray, asRecord, asString, type JsonRecord } from './json-guards';
import type { ImportWarning, ImportedEndpoint } from './types';

const SCRIPT_EVENTS = new Set(['prerequest', 'test']);
const JSON_LANGUAGE = 'json';
const DEFAULT_ENDPOINT_NAME = 'Request';

/** Postman keeps the on/off switch as `disabled`; the model keeps it as `enabled`. */
function toKeyValue(entry: unknown): KeyValue | null {
  const record = asRecord(entry);
  if (!record) return null;
  return {
    key: asString(record.key),
    value: asString(record.value),
    enabled: record.disabled !== true,
  };
}

function toKeyValues(entries: unknown): KeyValue[] {
  return asArray(entries)
    .map(toKeyValue)
    .filter((entry): entry is KeyValue => entry !== null);
}

/** Postman lists the value of each `:name` segment next to the URL. */
function readPathParams(url: unknown): PathParam[] {
  return asArray(asRecord(url)?.variable).flatMap((entry) => {
    const record = asRecord(entry);
    const name = asString(record?.key);
    const value = asString(record?.value);
    const description = asString(record?.description);
    if (name === '' || (value === '' && description === '')) return [];
    return [{ name, value, ...(description !== '' && { description }) }];
  });
}

function joinParts(part: unknown, separator: string): string {
  return Array.isArray(part) ? part.map(asString).join(separator) : asString(part);
}

function rawUrlOf(url: JsonRecord): string {
  const raw = asString(url.raw);
  if (raw !== '') return raw;
  const protocol = asString(url.protocol);
  const host = joinParts(url.host, '.');
  const path = joinParts(url.path, '/');
  const origin = protocol === '' ? host : `${protocol}://${host}`;
  return path === '' ? origin : `${origin}/${path}`;
}

function withoutQuery(url: string): string {
  const queryStart = url.indexOf('?');
  return queryStart === -1 ? url : url.slice(0, queryStart);
}

interface UrlAndParams {
  url: string;
  params: KeyValue[];
}

/** The endpoint url carries only the enabled query; disabled params live in the params list. */
function readUrl(value: unknown): UrlAndParams {
  if (typeof value === 'string') return { url: value, params: parseQuery(value) };
  const record = asRecord(value);
  if (!record) return { url: '', params: [] };
  const raw = rawUrlOf(record);
  if (!Array.isArray(record.query)) return { url: raw, params: parseQuery(raw) };
  const params = toKeyValues(record.query);
  return { url: applyParamsToUrl(withoutQuery(raw), params), params };
}

function readMethod(value: unknown): HttpMethod {
  const method = asString(value).toUpperCase();
  return (Object.values(HttpMethod) as string[]).includes(method)
    ? (method as HttpMethod)
    : HttpMethod.Get;
}

function toFormFields(entries: unknown): FormField[] {
  return asArray(entries).flatMap((entry) => {
    const record = asRecord(entry);
    if (!record) return [];
    const isFile = record.type === 'file';
    return [
      {
        key: asString(record.key),
        value: isFile ? '' : asString(record.value),
        enabled: record.disabled !== true,
        kind: isFile ? ('file' as const) : ('text' as const),
        ...(isFile ? { filePath: asString(record.src) } : {}),
      },
    ];
  });
}

function rawBody(body: JsonRecord): Body {
  const content = asString(body.raw);
  const language = asString(asRecord(asRecord(body.options)?.raw)?.language).toLowerCase();
  return language === JSON_LANGUAGE ? { type: 'json', content } : { type: 'text', content };
}

interface ReadBody {
  body: Body;
  unsupportedMode: string | null;
}

function readBody(value: unknown): ReadBody {
  const record = asRecord(value);
  const mode = asString(record?.mode);
  if (!record || mode === '') return { body: { type: 'none' }, unsupportedMode: null };
  switch (mode) {
    case 'raw':
      return { body: rawBody(record), unsupportedMode: null };
    case 'urlencoded':
      return {
        body: { type: 'urlencoded', fields: toKeyValues(record.urlencoded) },
        unsupportedMode: null,
      };
    case 'formdata':
      return {
        body: { type: 'form', fields: toFormFields(record.formdata) },
        unsupportedMode: null,
      };
    default:
      return { body: { type: 'none' }, unsupportedMode: mode };
  }
}

/** Postman stores auth parameters as `[{ key, value }]` lists. */
function authParameters(auth: JsonRecord, type: string): Record<string, string> {
  return Object.fromEntries(
    asArray(auth[type]).flatMap((entry) => {
      const record = asRecord(entry);
      return record ? [[asString(record.key), asString(record.value)]] : [];
    }),
  );
}

export interface ReadAuth {
  auth: Auth | null;
  unsupportedType: string | null;
}

/** `null` auth means the request declares none and inherits from its parent. */
export function readAuth(value: unknown): ReadAuth {
  const record = asRecord(value);
  const type = asString(record?.type);
  if (!record || type === '') return { auth: null, unsupportedType: null };
  const parameters = authParameters(record, type);
  switch (type) {
    case 'noauth':
      return { auth: { type: 'none' }, unsupportedType: null };
    case 'bearer':
      return { auth: { type: 'bearer', token: parameters.token ?? '' }, unsupportedType: null };
    case 'basic':
      return {
        auth: {
          type: 'basic',
          username: parameters.username ?? '',
          password: parameters.password ?? '',
        },
        unsupportedType: null,
      };
    case 'apikey':
      return {
        auth: {
          type: 'apikey',
          key: parameters.key ?? '',
          value: parameters.value ?? '',
          in: parameters.in === 'query' ? 'query' : 'header',
        },
        unsupportedType: null,
      };
    case 'oauth2':
      return {
        auth: {
          type: 'oauth2',
          tokenUrl: parameters.accessTokenUrl ?? '',
          clientId: parameters.clientId ?? '',
          clientSecret: parameters.clientSecret ?? '',
          ...(parameters.scope ? { scope: parameters.scope } : {}),
        },
        unsupportedType: null,
      };
    default:
      return { auth: null, unsupportedType: type };
  }
}

function hasScripts(item: JsonRecord): boolean {
  return asArray(item.event).some((event) => {
    const record = asRecord(event);
    if (!record || !SCRIPT_EVENTS.has(asString(record.listen))) return false;
    const lines = asRecord(record.script)?.exec;
    return asArray(lines).some((line) => asString(line).trim() !== '');
  });
}

export interface ReadEndpoint {
  endpoint: ImportedEndpoint;
  warnings: ImportWarning[];
}

/** Reads a Postman request item. `inheritedAuth` is the auth a parent folder declared. */
export function readEndpoint(item: JsonRecord, inheritedAuth: Auth | null): ReadEndpoint {
  const name = asString(item.name) || DEFAULT_ENDPOINT_NAME;
  const request = typeof item.request === 'string' ? { url: item.request } : asRecord(item.request);
  const { url, params } = readUrl(request?.url);
  const pathParams = readPathParams(request?.url);
  const { body, unsupportedMode } = readBody(request?.body);
  const own = readAuth(request?.auth);
  const warnings: ImportWarning[] = [];
  if (hasScripts(item)) warnings.push({ kind: 'scripts-not-converted', endpoint: name });
  if (unsupportedMode)
    warnings.push({ kind: 'unsupported-body', endpoint: name, mode: unsupportedMode });
  if (own.unsupportedType) {
    warnings.push({ kind: 'unsupported-auth', where: name, type: own.unsupportedType });
  }

  return {
    endpoint: {
      name,
      method: readMethod(request?.method),
      url,
      params,
      ...(pathParams.length > 0 && { pathParams }),
      headers: toKeyValues(request?.header),
      body,
      auth: own.auth ?? inheritedAuth ?? { type: 'inherit' },
      preScript: '',
      postScript: '',
    },
    warnings,
  };
}
