import type { Auth, Endpoint } from '../model';
import type { DynamicProvider } from '../variables/dynamic';
import type { VariableContext } from '../variables/types';

export interface HttpHeader {
  name: string;
  value: string;
}

export interface HttpFormField {
  name: string;
  kind: 'text' | 'file';
  value: string;
  filePath?: string;
}

export type HttpBody =
  | { type: 'none' }
  | { type: 'raw'; content: string }
  | { type: 'form'; fields: HttpFormField[] };

export interface HttpRequestSpec {
  method: string;
  url: string;
  headers: HttpHeader[];
  body: HttpBody;
}

export interface BuildRequestInput {
  endpoint: Endpoint;
  variables: VariableContext;
  /** Raw base URL of the active environment; may contain variables. */
  baseUrl: string | null;
  environmentAuth: Auth | null;
  collectionAuth: Auth | null;
  oauth2Token?: string;
  dynamic?: DynamicProvider;
}

export type BuildRequestResult =
  | { ok: true; request: HttpRequestSpec; unresolved: string[] }
  | { ok: false; reason: 'relative-without-base'; unresolved: string[] };
