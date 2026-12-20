import { HttpMethod, type Auth, type Body, type FormField, type KeyValue } from '../model';
import { isAbsoluteUrl, parseQuery, stripBaseUrl } from '../url/url';
import { tokenizeCommand } from './curl-tokenizer';
import {
  importFailed,
  importSucceeded,
  type ImportOutcome,
  type ImportWarning,
  type ImportedEndpoint,
} from './types';

const CONTENT_TYPE = 'content-type';
const CONTENT_TYPE_JSON = 'application/json';
const CONTENT_TYPE_URLENCODED = 'application/x-www-form-urlencoded';
const FORM_FILE_PREFIX = '@';
const LONG_OPTION_PREFIX = '--';
const SHORT_OPTION_PREFIX = '-';

type ValueOption =
  | 'method'
  | 'header'
  | 'data'
  | 'dataUrlencode'
  | 'form'
  | 'user'
  | 'url'
  | 'agent'
  | 'cookie'
  | 'referer'
  | 'skip';

const VALUE_OPTIONS: Record<string, ValueOption> = {
  '-X': 'method',
  '--request': 'method',
  '-H': 'header',
  '--header': 'header',
  '-d': 'data',
  '--data': 'data',
  '--data-raw': 'data',
  '--data-binary': 'data',
  '--data-ascii': 'data',
  '--data-urlencode': 'dataUrlencode',
  '-F': 'form',
  '--form': 'form',
  '--form-string': 'form',
  '-u': 'user',
  '--user': 'user',
  '--url': 'url',
  '-A': 'agent',
  '--user-agent': 'agent',
  '-b': 'cookie',
  '--cookie': 'cookie',
  '-e': 'referer',
  '--referer': 'referer',
  // Options that take a value but do not change the request we model.
  '-o': 'skip',
  '--output': 'skip',
  '-m': 'skip',
  '--max-time': 'skip',
  '--connect-timeout': 'skip',
  '-x': 'skip',
  '--proxy': 'skip',
  '-w': 'skip',
  '--write-out': 'skip',
  '--retry': 'skip',
  '-c': 'skip',
  '--cookie-jar': 'skip',
  '-D': 'skip',
  '--dump-header': 'skip',
  '--cacert': 'skip',
  '--cert': 'skip',
  '--key': 'skip',
};

const FLAG_OPTIONS = new Set([
  '-s',
  '--silent',
  '-S',
  '--show-error',
  '-k',
  '--insecure',
  '-L',
  '--location',
  '-i',
  '--include',
  '-v',
  '--verbose',
  '--compressed',
  '-f',
  '--fail',
  '-g',
  '--globoff',
  '-#',
  '--progress-bar',
  '-N',
  '--no-buffer',
  '--http1.1',
  '--http2',
  '--tlsv1.2',
  '--tr-encoding',
]);
const GET_FLAGS = new Set(['-G', '--get']);
const HEAD_FLAGS = new Set(['-I', '--head']);

interface ParsedOptions {
  url: string | null;
  method: string | null;
  headers: KeyValue[];
  data: string[];
  urlencoded: string[];
  forms: string[];
  user: string | null;
  asGet: boolean;
  asHead: boolean;
  warnings: ImportWarning[];
}

function emptyOptions(): ParsedOptions {
  return {
    url: null,
    method: null,
    headers: [],
    data: [],
    urlencoded: [],
    forms: [],
    user: null,
    asGet: false,
    asHead: false,
    warnings: [],
  };
}

function splitHeader(raw: string): KeyValue | null {
  const separator = raw.indexOf(':');
  if (separator <= 0) return null;
  return {
    key: raw.slice(0, separator).trim(),
    value: raw.slice(separator + 1).trim(),
    enabled: true,
  };
}

function applyValue(options: ParsedOptions, kind: ValueOption, value: string): void {
  switch (kind) {
    case 'method':
      options.method = value.toUpperCase();
      break;
    case 'header': {
      const header = splitHeader(value);
      if (header) options.headers.push(header);
      break;
    }
    case 'data':
      options.data.push(value);
      break;
    case 'dataUrlencode':
      options.urlencoded.push(value);
      break;
    case 'form':
      options.forms.push(value);
      break;
    case 'user':
      options.user = value;
      break;
    case 'url':
      options.url = value;
      break;
    case 'agent':
      options.headers.push({ key: 'User-Agent', value, enabled: true });
      break;
    case 'cookie':
      options.headers.push({ key: 'Cookie', value, enabled: true });
      break;
    case 'referer':
      options.headers.push({ key: 'Referer', value, enabled: true });
      break;
    case 'skip':
      break;
  }
}

/** `-XPOST` and `--request=POST` carry their value in the same word. */
function splitAttachedValue(token: string): { name: string; value: string | null } {
  if (token.startsWith(LONG_OPTION_PREFIX)) {
    const equals = token.indexOf('=');
    return equals === -1
      ? { name: token, value: null }
      : { name: token.slice(0, equals), value: token.slice(equals + 1) };
  }
  const shortName = token.slice(0, 2);
  const takesValue = token.length > 2 && VALUE_OPTIONS[shortName] !== undefined;
  return takesValue ? { name: shortName, value: token.slice(2) } : { name: token, value: null };
}

/** `-sSL` is three flags in one word; a word whose first letter takes a value is not. */
function isCombinedFlags(token: string): boolean {
  if (token.startsWith(LONG_OPTION_PREFIX) || token.length <= 2) return false;
  return VALUE_OPTIONS[token.slice(0, 2)] === undefined;
}

function readFlag(options: ParsedOptions, name: string): void {
  if (GET_FLAGS.has(name)) {
    options.asGet = true;
  } else if (HEAD_FLAGS.has(name)) {
    options.asHead = true;
  } else if (!FLAG_OPTIONS.has(name)) {
    options.warnings.push({ kind: 'unknown-option', option: name });
  }
}

function readOptions(tokens: string[]): ParsedOptions {
  const options = emptyOptions();
  let index = 1; // tokens[0] is `curl`
  while (index < tokens.length) {
    const token = tokens[index];
    index += 1;
    if (!token.startsWith(SHORT_OPTION_PREFIX) || token === SHORT_OPTION_PREFIX) {
      options.url ??= token;
    } else if (isCombinedFlags(token)) {
      [...token.slice(1)].forEach((letter) => readFlag(options, `-${letter}`));
    } else {
      const { name, value } = splitAttachedValue(token);
      const kind = VALUE_OPTIONS[name];
      if (kind) applyValue(options, kind, value ?? tokens[index++] ?? '');
      else readFlag(options, name);
    }
  }
  return options;
}

function headerValue(headers: KeyValue[], name: string): string | undefined {
  return headers.find((header) => header.key.toLowerCase() === name)?.value;
}

function withoutHeader(headers: KeyValue[], name: string): KeyValue[] {
  return headers.filter((header) => header.key.toLowerCase() !== name);
}

function looksLikeJson(text: string): boolean {
  const trimmed = text.trim();
  if (!/^[[{]/.test(trimmed)) return false;
  try {
    JSON.parse(trimmed);
    return true;
  } catch {
    return false;
  }
}

function decodeFormComponent(text: string): string {
  try {
    return decodeURIComponent(text.replace(/\+/g, ' '));
  } catch {
    return text;
  }
}

function toUrlencodedFields(data: string): KeyValue[] {
  return data
    .split('&')
    .filter((pair) => pair !== '')
    .map((pair) => {
      const separator = pair.indexOf('=');
      const key = separator === -1 ? pair : pair.slice(0, separator);
      const value = separator === -1 ? '' : pair.slice(separator + 1);
      return { key: decodeFormComponent(key), value: decodeFormComponent(value), enabled: true };
    });
}

function toFormFields(forms: string[]): FormField[] {
  return forms.map((form) => {
    const separator = form.indexOf('=');
    const key = separator === -1 ? form : form.slice(0, separator);
    const value = separator === -1 ? '' : form.slice(separator + 1);
    const isFile = value.startsWith(FORM_FILE_PREFIX);
    return {
      key,
      value: isFile ? '' : value,
      enabled: true,
      kind: isFile ? 'file' : 'text',
      ...(isFile ? { filePath: value.slice(FORM_FILE_PREFIX.length).split(';')[0] } : {}),
    };
  });
}

interface BuiltBody {
  body: Body;
  headers: KeyValue[];
}

function buildBody(options: ParsedOptions): BuiltBody {
  const contentType = headerValue(options.headers, CONTENT_TYPE)?.toLowerCase() ?? '';
  if (options.forms.length > 0) {
    // The boundary is generated when sending, so a copied multipart header would be wrong.
    return {
      body: { type: 'form', fields: toFormFields(options.forms) },
      headers: withoutHeader(options.headers, CONTENT_TYPE),
    };
  }
  const encoded = options.urlencoded.map((entry) => {
    const separator = entry.indexOf('=');
    return separator === -1
      ? encodeURIComponent(entry)
      : `${entry.slice(0, separator)}=${encodeURIComponent(entry.slice(separator + 1))}`;
  });
  const data = [...options.data, ...encoded].join('&');
  if (data === '') return { body: { type: 'none' }, headers: options.headers };

  const isJson = contentType.includes('json') || (contentType === '' && looksLikeJson(data));
  if (isJson) {
    const matchesDefault = contentType === '' || contentType === CONTENT_TYPE_JSON;
    return {
      body: { type: 'json', content: data },
      headers: matchesDefault ? withoutHeader(options.headers, CONTENT_TYPE) : options.headers,
    };
  }
  const isForm =
    contentType.includes(CONTENT_TYPE_URLENCODED) ||
    (contentType === '' && /^[^=&\s]+=/.test(data));
  if (isForm) {
    const matchesDefault = contentType === '' || contentType === CONTENT_TYPE_URLENCODED;
    return {
      body: { type: 'urlencoded', fields: toUrlencodedFields(data) },
      headers: matchesDefault ? withoutHeader(options.headers, CONTENT_TYPE) : options.headers,
    };
  }
  return { body: { type: 'text', content: data }, headers: options.headers };
}

function toAuth(user: string | null): Auth {
  if (user === null) return { type: 'inherit' };
  const separator = user.indexOf(':');
  return separator === -1
    ? { type: 'basic', username: user, password: '' }
    : { type: 'basic', username: user.slice(0, separator), password: user.slice(separator + 1) };
}

function toMethod(options: ParsedOptions, hasBody: boolean): HttpMethod {
  const explicit = options.method?.toUpperCase();
  if (explicit && (Object.values(HttpMethod) as string[]).includes(explicit)) {
    return explicit as HttpMethod;
  }
  if (options.asHead) return HttpMethod.Head;
  return hasBody && !options.asGet ? HttpMethod.Post : HttpMethod.Get;
}

function withScheme(url: string): string {
  const needsScheme = !isAbsoluteUrl(url) && !url.startsWith('/') && !url.startsWith('{{');
  return needsScheme ? `http://${url}` : url;
}

function withQueryFromData(url: string, data: string[], enabled: boolean): string {
  if (!enabled || data.length === 0) return url;
  return `${url}${url.includes('?') ? '&' : '?'}${data.join('&')}`;
}

function nameFor(method: string, url: string): string {
  const path = url.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i, '').split(/[?#]/)[0];
  return `${method} ${path === '' ? url : path}`;
}

/**
 * Turns a `curl` command (bash or Windows cmd) into an endpoint. A URL that starts with the
 * active environment's base URL is stored as a path (SPEC §13).
 */
export function importCurl(
  command: string,
  baseUrl: string | null = null,
): ImportOutcome<ImportedEndpoint> {
  const tokens = tokenizeCommand(command.trim());
  if (tokens.length === 0) return importFailed('empty');
  if (tokens[0] !== 'curl') return importFailed('invalid-document');

  const options = readOptions(tokens);
  if (options.url === null || options.url === '') return importFailed('no-url');

  const sendsBody =
    options.data.length > 0 || options.urlencoded.length > 0 || options.forms.length > 0;
  const method = toMethod(options, sendsBody);
  const built = options.asGet
    ? { body: { type: 'none' } as Body, headers: options.headers }
    : buildBody(options);
  const withData = withQueryFromData(
    withScheme(options.url),
    [...options.data, ...options.urlencoded],
    options.asGet,
  );
  const url = stripBaseUrl(withData, baseUrl).value;

  return importSucceeded(
    {
      name: nameFor(method, url),
      method,
      url,
      params: parseQuery(url),
      headers: built.headers,
      body: built.body,
      auth: toAuth(options.user),
      preScript: '',
      postScript: '',
    },
    options.warnings,
  );
}
