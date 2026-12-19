import type { Auth, Body, FormField, KeyValue } from '../model';

function carriedFields(body: Body): KeyValue[] {
  return body.type === 'urlencoded' || body.type === 'form' ? body.fields : [];
}

function carriedContent(body: Body): string {
  return body.type === 'json' || body.type === 'text' ? body.content : '';
}

/** Switching type keeps what can be carried over: text between json and text, rows between the two form kinds. */
export function changeBodyType(body: Body, type: Body['type']): Body {
  if (body.type === type) return body;
  switch (type) {
    case 'none':
      return { type };
    case 'json':
    case 'text':
      return { type, content: carriedContent(body) };
    case 'urlencoded':
      return {
        type,
        fields: carriedFields(body).map(({ key, value, enabled, description }) => ({
          key,
          value,
          enabled,
          description,
        })),
      };
    case 'form':
      return {
        type,
        fields: carriedFields(body).map((field): FormField => ({ kind: 'text', ...field })),
      };
  }
}

const DEFAULT_AUTH: Record<Auth['type'], Auth> = {
  inherit: { type: 'inherit' },
  none: { type: 'none' },
  bearer: { type: 'bearer', token: '' },
  basic: { type: 'basic', username: '', password: '' },
  apikey: { type: 'apikey', key: '', value: '', in: 'header' },
  oauth2: { type: 'oauth2', tokenUrl: '', clientId: '', clientSecret: '' },
};

export function changeAuthType(auth: Auth, type: Auth['type']): Auth {
  return auth.type === type ? auth : DEFAULT_AUTH[type];
}
