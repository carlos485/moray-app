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

export interface Endpoint {
  method: HttpMethod;
  url: string;
  params: KeyValue[];
  headers: KeyValue[];
  body: Body;
  auth: Auth;
}
