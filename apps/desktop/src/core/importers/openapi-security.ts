import type { Auth } from '../model';
import { asArray, asRecord, asString, type JsonRecord } from './json-guards';
import { resolveRef } from './openapi-schema';
import type { ImportWarning, ImportedVariable } from './types';

const TOKEN_VARIABLE = 'token';
const USERNAME_VARIABLE = 'username';
const PASSWORD_VARIABLE = 'password';
const API_KEY_VARIABLE = 'apiKey';

export interface CollectionSecurity {
  auth: Auth;
  /** Empty variables the auth refers to, so `{{token}}` resolves to something editable. */
  variables: ImportedVariable[];
  warnings: ImportWarning[];
}

const NO_SECURITY: CollectionSecurity = { auth: { type: 'none' }, variables: [], warnings: [] };

function placeholder(key: string): ImportedVariable {
  return { key, value: '', isSecret: true, enabled: true };
}

function schemesOf(document: JsonRecord): JsonRecord {
  return (
    asRecord(asRecord(document.components)?.securitySchemes) ??
    asRecord(document.securityDefinitions) ??
    {}
  );
}

function fromScheme(name: string, scheme: JsonRecord): CollectionSecurity {
  const type = asString(scheme.type);
  const httpScheme = asString(scheme.scheme).toLowerCase();
  if ((type === 'http' && httpScheme === 'bearer') || type === 'bearerAuth') {
    return {
      auth: { type: 'bearer', token: `{{${TOKEN_VARIABLE}}}` },
      variables: [placeholder(TOKEN_VARIABLE)],
      warnings: [],
    };
  }
  if ((type === 'http' && httpScheme === 'basic') || type === 'basic') {
    return {
      auth: {
        type: 'basic',
        username: `{{${USERNAME_VARIABLE}}}`,
        password: `{{${PASSWORD_VARIABLE}}}`,
      },
      variables: [
        { ...placeholder(USERNAME_VARIABLE), isSecret: false },
        placeholder(PASSWORD_VARIABLE),
      ],
      warnings: [],
    };
  }
  const location = asString(scheme.in);
  if (type === 'apiKey' && (location === 'header' || location === 'query')) {
    return {
      auth: {
        type: 'apikey',
        key: asString(scheme.name),
        value: `{{${API_KEY_VARIABLE}}}`,
        in: location,
      },
      variables: [placeholder(API_KEY_VARIABLE)],
      warnings: [],
    };
  }
  return { ...NO_SECURITY, warnings: [{ kind: 'unsupported-auth', where: name, type }] };
}

/** The first global security requirement becomes the collection auth (SPEC §13). */
export function readSecurity(document: JsonRecord): CollectionSecurity {
  const requirement = asRecord(asArray(document.security)[0]);
  const name = requirement ? Object.keys(requirement)[0] : undefined;
  if (name === undefined) return NO_SECURITY;
  const scheme = asRecord(resolveRef(document, schemesOf(document)[name]));
  return scheme ? fromScheme(name, scheme) : NO_SECURITY;
}
