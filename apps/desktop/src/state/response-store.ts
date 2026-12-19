import { createStore, type StoreApi } from 'zustand/vanilla';
import { resolveEffectiveAuth } from '../core/auth/auth';
import {
  createTokenCache,
  getOAuth2Token,
  OAuth2TokenError,
  type TokenCache,
} from '../core/auth/oauth2-token';
import type { Auth, ConcreteAuth, Endpoint } from '../core/model';
import { buildRequest } from '../core/request/build';
import type { HttpRequestSpec } from '../core/request/types';
import { interpolate } from '../core/variables/resolve';
import type { VariableContext } from '../core/variables/types';
import {
  HttpSendError,
  type HttpClient,
  type HttpFailure,
  type HttpResponse,
  type HttpSendOptions,
} from '../data/http/http-client';
import { newId } from '../data/local/sql';

const DEFAULT_TIMEOUT_MS = 30_000;

/** Until the settings screen exists (SPEC §3.7) every send uses these. */
export const DEFAULT_SEND_OPTIONS: HttpSendOptions = {
  timeoutMs: DEFAULT_TIMEOUT_MS,
  followRedirects: true,
  ignoreSslErrors: false,
};

type OAuth2Auth = Extract<ConcreteAuth, { type: 'oauth2' }>;

/** The token request travels under its own id so it can be cancelled with the main one. */
function tokenRequestId(requestId: string): string {
  return `${requestId}-token`;
}

export type SendFailure =
  HttpFailure | { kind: 'relativeUrl' } | { kind: 'oauth2'; message: string };

export type Exchange =
  | { status: 'sending'; requestId: string }
  | { status: 'done'; sent: HttpRequestSpec; unresolved: string[]; response: HttpResponse }
  | { status: 'failed'; sent: HttpRequestSpec | null; unresolved: string[]; failure: SendFailure };

/** What a send needs to know, already resolved by the caller from the active collection and environment. */
export interface SendInput {
  endpointId: string;
  endpoint: Endpoint;
  variables: VariableContext;
  /** Raw base URL of the active environment; may contain variables. */
  baseUrl: string | null;
  environmentAuth: Auth | null;
  collectionAuth: Auth | null;
}

export interface ResponseStore {
  /** Last exchange per endpoint; kept in memory only (SPEC §3.5). */
  exchanges: Record<string, Exchange>;
  send: (input: SendInput) => Promise<void>;
  cancel: (endpointId: string) => Promise<void>;
}

export type ResponseStoreApi = StoreApi<ResponseStore>;

function toSendFailure(error: unknown): SendFailure {
  if (error instanceof HttpSendError) return error.failure;
  if (error instanceof OAuth2TokenError) return { kind: 'oauth2', message: error.message };
  return { kind: 'network', message: String(error) };
}

function interpolatedOAuth2(auth: OAuth2Auth, variables: VariableContext): OAuth2Auth {
  const apply = (template: string) => interpolate(template, variables).text;
  return {
    ...auth,
    tokenUrl: apply(auth.tokenUrl),
    clientId: apply(auth.clientId),
    clientSecret: apply(auth.clientSecret),
    scope: auth.scope === undefined ? undefined : apply(auth.scope),
  };
}

export function createResponseStore(http: HttpClient): ResponseStoreApi {
  const tokenCache: TokenCache = createTokenCache();

  return createStore<ResponseStore>((set, get) => {
    const record = (endpointId: string, exchange: Exchange) =>
      set((state) => ({ exchanges: { ...state.exchanges, [endpointId]: exchange } }));

    /** A newer send for the same endpoint replaces this one: its late answer must be dropped. */
    const isCurrent = (endpointId: string, requestId: string) => {
      const current = get().exchanges[endpointId];
      return current?.status === 'sending' && current.requestId === requestId;
    };

    const fetchOAuth2Token = (input: SendInput, requestId: string): Promise<string | undefined> => {
      const { auth } = resolveEffectiveAuth({
        endpoint: input.endpoint.auth,
        environment: input.environmentAuth,
        collection: input.collectionAuth,
      });
      if (auth.type !== 'oauth2') return Promise.resolve(undefined);
      return getOAuth2Token(
        interpolatedOAuth2(auth, input.variables),
        async (request) => {
          const { status, bodyText } = await http.send(
            tokenRequestId(requestId),
            request,
            DEFAULT_SEND_OPTIONS,
          );
          return { status, bodyText };
        },
        tokenCache,
      );
    };

    const run = async (input: SendInput, requestId: string) => {
      const oauth2Token = await fetchOAuth2Token(input, requestId);
      // A newer send or a cancellation may have replaced this one while the token was fetched.
      if (!isCurrent(input.endpointId, requestId)) return;
      const built = buildRequest({ ...input, oauth2Token });
      if (!built.ok) {
        if (!isCurrent(input.endpointId, requestId)) return;
        return record(input.endpointId, {
          status: 'failed',
          sent: null,
          unresolved: built.unresolved,
          failure: { kind: 'relativeUrl' },
        });
      }
      try {
        const response = await http.send(requestId, built.request, DEFAULT_SEND_OPTIONS);
        if (!isCurrent(input.endpointId, requestId)) return;
        record(input.endpointId, {
          status: 'done',
          sent: built.request,
          unresolved: built.unresolved,
          response,
        });
      } catch (error) {
        if (!isCurrent(input.endpointId, requestId)) return;
        record(input.endpointId, {
          status: 'failed',
          sent: built.request,
          unresolved: built.unresolved,
          failure: toSendFailure(error),
        });
      }
    };

    return {
      exchanges: {},
      send: async (input) => {
        const requestId = newId();
        record(input.endpointId, { status: 'sending', requestId });
        try {
          await run(input, requestId);
        } catch (error) {
          if (!isCurrent(input.endpointId, requestId)) return;
          record(input.endpointId, {
            status: 'failed',
            sent: null,
            unresolved: [],
            failure: toSendFailure(error),
          });
        }
      },
      cancel: async (endpointId) => {
        const current = get().exchanges[endpointId];
        if (current?.status !== 'sending') return;
        await Promise.all([
          http.cancel(current.requestId),
          http.cancel(tokenRequestId(current.requestId)),
        ]);
      },
    };
  });
}
