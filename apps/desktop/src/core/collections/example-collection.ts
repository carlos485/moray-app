import { CollectionColor } from './collection-color';
import type { ImportedCollection, ImportedEndpoint } from '../importers/types';
import { HttpMethod } from '../model';

const NO_AUTH = { type: 'none' } as const;

function endpoint(
  name: string,
  method: HttpMethod,
  url: string,
  extras: Partial<ImportedEndpoint> = {},
): ImportedEndpoint {
  return {
    name,
    method,
    url,
    params: [],
    headers: [],
    body: { type: 'none' },
    auth: { type: 'inherit' },
    preScript: '',
    postScript: '',
    ...extras,
  };
}

const JSON_BODY = `{
  "greeting": "{{greeting}}",
  "requestId": "{{$uuid}}"
}`;

const LOGIN_SCRIPT = `const echoed = moray.response.json();
moray.env.set('token', 'demo-' + echoed.json.user);
moray.test('responds 200', () => moray.expect(moray.response.status).toBe(200));`;

const BEARER_SCRIPT = `moray.test('sends the saved token', () => {
  moray.expect(moray.response.json().headers).toHaveProperty('Authorization');
});`;

const DELAY_SCRIPT = `moray.test('answers in under five seconds', () => {
  moray.expect(moray.response.timeMs).toBeLessThan(5000);
});`;

const HEADER_PRE_SCRIPT = `moray.request.headers['X-Greeting'] = moray.vars.get('greeting');`;

const BASICS = [
  endpoint('Primera petición', HttpMethod.Get, '/get'),
  endpoint('Enviar JSON con variables', HttpMethod.Post, '/post', {
    headers: [{ key: 'Content-Type', value: 'application/json', enabled: true }],
    body: { type: 'json', content: JSON_BODY },
  }),
  endpoint('Probar un código de estado', HttpMethod.Get, '/status/418'),
];

const AUTHENTICATION = [
  endpoint('Iniciar sesión', HttpMethod.Post, '/post', {
    headers: [{ key: 'Content-Type', value: 'application/json', enabled: true }],
    body: { type: 'json', content: '{ "user": "demo" }' },
    postScript: LOGIN_SCRIPT,
  }),
  endpoint('Usar el token guardado', HttpMethod.Get, '/headers', {
    auth: { type: 'bearer', token: '{{token}}' },
    postScript: BEARER_SCRIPT,
  }),
];

const SCRIPTS = [
  endpoint('Medir el tiempo de respuesta', HttpMethod.Get, '/delay/1', {
    postScript: DELAY_SCRIPT,
  }),
  endpoint('Enviar un header desde un script', HttpMethod.Get, '/headers', {
    preScript: HEADER_PRE_SCRIPT,
  }),
  endpoint('Leer la respuesta', HttpMethod.Get, '/get?demo=1', {
    postScript: `moray.log(moray.response.json().args);`,
  }),
];

/** The ready-made collection offered to people who are just starting (SPEC §13). Its requests go
 * to public test services, so it needs a connection. */
export function buildExampleCollection(): ImportedCollection {
  return {
    name: 'Moray — Ejemplo',
    description: 'Una colección para explorar ambientes, variables y scripts.',
    color: CollectionColor.Ocre,
    auth: NO_AUTH,
    endpoints: [],
    folders: [
      { name: 'Básicos', folders: [], endpoints: BASICS },
      { name: 'Autenticación', folders: [], endpoints: AUTHENTICATION },
      { name: 'Scripts', folders: [], endpoints: SCRIPTS },
    ],
    variables: [
      { key: 'greeting', value: 'Hola desde la colección', isSecret: false, enabled: true },
    ],
    environments: [
      {
        name: 'httpbin',
        baseUrl: 'https://httpbin.org',
        variables: [
          { key: 'greeting', value: 'Hola desde httpbin', isSecret: false, enabled: true },
          { key: 'apiKey', value: 'demo-key', isSecret: true, enabled: true },
        ],
      },
      { name: 'postman-echo', baseUrl: 'https://postman-echo.com', variables: [] },
    ],
  };
}

export interface ExampleHighlight {
  method: HttpMethod;
  path: string;
  name: string;
}

/** The requests the example dialog lists: the first of the basics and the login flow. */
export function exampleHighlights(collection: ImportedCollection): ExampleHighlight[] {
  const [basics, authentication] = collection.folders;
  return [...basics.endpoints.slice(0, 2), ...authentication.endpoints].map(
    ({ method, url, name }) => ({ method, path: url, name }),
  );
}
