import type { CollectionColor } from '../collections/collection-color';
import type { Auth, Endpoint } from '../model';
import type { SealedValue } from '../vault/types';

export interface ImportedEndpoint extends Endpoint {
  name: string;
  preScript: string;
  postScript: string;
}

export interface ImportedFolder {
  name: string;
  folders: ImportedFolder[];
  endpoints: ImportedEndpoint[];
}

export interface ImportedVariable {
  /** Only when the caller needs it beforehand, e.g. a protected value sealed against it. */
  id?: string;
  key: string;
  value: string;
  isSecret: boolean;
  isProtected?: boolean;
  /** The encrypted value of a protected variable; its `value` is empty. */
  sealed?: SealedValue | null;
  enabled: boolean;
}

export interface ImportedEnvironment {
  name: string;
  baseUrl: string | null;
  variables: ImportedVariable[];
}

export interface ImportedCollection {
  name: string;
  description: string;
  /** Imports from other tools carry no color: the collection gets the default one. */
  color?: CollectionColor;
  auth: Auth;
  /** Endpoints that live directly in the collection. */
  endpoints: ImportedEndpoint[];
  folders: ImportedFolder[];
  variables: ImportedVariable[];
  environments: ImportedEnvironment[];
}

/** Things the import could not carry over; the UI words them (SPEC §13). */
export type ImportWarning =
  | { kind: 'scripts-not-converted'; endpoint: string }
  | { kind: 'unsupported-body'; endpoint: string; mode: string }
  | { kind: 'unsupported-auth'; where: string; type: string }
  | { kind: 'unknown-option'; option: string };

export type ImportFailureReason =
  'empty' | 'invalid-json' | 'invalid-document' | 'unsupported-version' | 'no-url';

export type ImportOutcome<Value> =
  | { ok: true; value: Value; warnings: ImportWarning[] }
  | { ok: false; reason: ImportFailureReason };

export function importSucceeded<Value>(
  value: Value,
  warnings: ImportWarning[] = [],
): ImportOutcome<Value> {
  return { ok: true, value, warnings };
}

export function importFailed(reason: ImportFailureReason): ImportOutcome<never> {
  return { ok: false, reason };
}
