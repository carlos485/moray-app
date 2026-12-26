export interface KeyValue {
  key: string;
  value: string;
  enabled: boolean;
  description?: string;
}

export interface FormField extends KeyValue {
  kind: 'text' | 'file';
  filePath?: string;
}

export type Body =
  | { type: 'none' }
  | { type: 'json' | 'text'; content: string }
  | { type: 'urlencoded'; fields: KeyValue[] }
  | { type: 'form'; fields: FormField[] };

export type Auth =
  | { type: 'inherit' }
  | { type: 'none' }
  | { type: 'bearer'; token: string }
  | { type: 'basic'; username: string; password: string }
  | { type: 'apikey'; key: string; value: string; in: 'header' | 'query' }
  | { type: 'oauth2'; tokenUrl: string; clientId: string; clientSecret: string; scope?: string };

export type ConcreteAuth = Exclude<Auth, { type: 'inherit' }>;

export enum HttpMethod {
  Get = 'GET',
  Post = 'POST',
  Put = 'PUT',
  Patch = 'PATCH',
  Delete = 'DELETE',
  Head = 'HEAD',
  Options = 'OPTIONS',
}

/** The value of a `:name` segment of the URL; it belongs to its endpoint only (SPEC §6.3). */
export interface PathParam {
  name: string;
  value: string;
  description?: string;
}

export interface Endpoint {
  method: HttpMethod;
  url: string;
  params: KeyValue[];
  /** Only the ones with a value or a description; the URL decides which exist. */
  pathParams?: PathParam[];
  headers: KeyValue[];
  body: Body;
  auth: Auth;
}
