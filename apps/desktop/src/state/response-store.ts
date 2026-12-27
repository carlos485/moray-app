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
import { hostOf } from '../core/url/host';
import { missingPathParams } from '../core/url/path-params';
import { maskRequest, protectedIdsInRequest } from '../core/vault/markers';
import { collectSealedValues, type ProtectedValueEntry } from '../core/vault/sealed-values';
import { interpolate } from '../core/variables/resolve';
import type { VariableContext } from '../core/variables/types';
import {
  HttpSendError,
  type ProtectedPayload,
  type HttpClient,
  type HttpFailure,
  type HttpResponse,
  type HttpSendOptions,
  type PhaseTiming,
} from '../data/http/http-client';
import { newId } from '../data/local/sql';
import {
  EMPTY_REPORT,
  runPostScript,
  runPreScript,
  type ScriptReport,
  type ScriptSupport,
} from './script-flow';
import type { VaultStoreApi } from './vault-store';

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
  | HttpFailure
  | { kind: 'relativeUrl' }
  | { kind: 'unresolvedVariables'; names: string[] }
  | { kind: 'missingPathParams'; names: string[] }
  | { kind: 'oauth2'; message: string }
  | { kind: 'script'; message: string };

export interface DoneExchange {
  status: 'done';
  /** Epoch milliseconds. */
  receivedAt: number;
  /** Identifies the bytes Rust keeps of a binary body. */
  requestId: string;
  /** Safe to show: protected values are hidden. */
  sent: HttpRequestSpec;
  /** The request with opaque markers, to copy it with values while unlocked. */
  template: HttpRequestSpec;
  sealedValues: ProtectedValueEntry[];
  response: HttpResponse;
  script: ScriptReport;
}

export type Exchange =
  | {
      status: 'sending';
      requestId: string;
      /** Epoch milliseconds, for the running counter. */
      startedAt: number;
      phases: PhaseTiming[];
      /** Known once the request is built. */
      host?: string;
      /** The last answer, to go back to it if this one is cancelled. */
      previous?: DoneExchange;
    }
  | DoneExchange
  | {
      status: 'failed';
      sent: HttpRequestSpec | null;
      template: HttpRequestSpec | null;
      sealedValues: ProtectedValueEntry[];
      failure: SendFailure;
      script: ScriptReport;
      /** How long it was in flight. */
      elapsedMs: number;
      /** The phases that did finish before it failed. */
      phases: PhaseTiming[];
      previous?: DoneExchange;
    };

/** What a send needs to know, already resolved by the caller from the active collection and environment. */
export interface SendInput {
  endpointId: string;
  endpoint: Endpoint;
  variables: VariableContext;
  /** Raw base URL of the active environment; may contain variables. */
  baseUrl: string | null;
  environmentAuth: Auth | null;
  collectionAuth: Auth | null;
  /** The endpoint's scripts, run around the send when there is something to run. */
  preScript?: string;
  postScript?: string;
  /** Changes to the send options for this request only. */
  overrides?: Partial<HttpSendOptions>;
  /** Hosts whose certificate the user accepted for the active environment. */
  trustedHosts?: string[];
}

export type FailedExchange = Extract<Exchange, { status: 'failed' }>;

export interface ResponseStore {
  /** Last exchange per endpoint; kept in memory only (SPEC §3.5). */
  exchanges: Record<string, Exchange>;
  send: (input: SendInput) => Promise<void>;
  cancel: (endpointId: string) => Promise<void>;
  /** Shows again the answer that came before a cancelled send. */
  restorePrevious: (endpointId: string) => void;
}

export type ResponseStoreApi = StoreApi<ResponseStore>;

function toSendFailure(error: unknown): SendFailure {
  if (error instanceof HttpSendError) return error.failure;
  if (error instanceof OAuth2TokenError) return { kind: 'oauth2', message: error.message };
  return { kind: 'network', cause: 'other', message: String(error) };
}

function sealedValuesOf(request: HttpRequestSpec, input: SendInput): ProtectedValueEntry[] {
  return collectSealedValues(protectedIdsInRequest(request), input.variables);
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

export function createResponseStore(
  http: HttpClient,
  vault: VaultStoreApi,
  scripts: ScriptSupport | null = null,
  sendOptions: () => HttpSendOptions = () => DEFAULT_SEND_OPTIONS,
): ResponseStoreApi {
  const tokenCache: TokenCache = createTokenCache();

  return createStore<ResponseStore>((set, get) => {
    const record = (endpointId: string, exchange: Exchange) =>
      set((state) => ({ exchanges: { ...state.exchanges, [endpointId]: exchange } }));

    const fail = (
      endpointId: string,
      failure: SendFailure,
      details: Partial<Pick<FailedExchange, 'sent' | 'template' | 'sealedValues' | 'script'>> = {},
    ) => {
      const current = get().exchanges[endpointId];
      const sending = current?.status === 'sending' ? current : null;
      record(endpointId, {
        status: 'failed',
        sent: null,
        template: null,
        sealedValues: [],
        script: EMPTY_REPORT,
        ...details,
        failure,
        elapsedMs: sending ? Date.now() - sending.startedAt : 0,
        previous: sending?.previous,
        phases: sending?.phases ?? [],
      });
    };

    /** A newer send for the same endpoint replaces this one: its late answer must be dropped. */
    const isCurrent = (endpointId: string, requestId: string) => {
      const current = get().exchanges[endpointId];
      return current?.status === 'sending' && current.requestId === requestId;
    };

    const cancelRequest = async (requestId: string) => {
      await Promise.all([http.cancel(requestId), http.cancel(tokenRequestId(requestId))]);
    };

    const addPhase = (endpointId: string, requestId: string, timing: PhaseTiming) => {
      const current = get().exchanges[endpointId];
      if (current?.status !== 'sending' || current.requestId !== requestId) return;
      record(endpointId, { ...current, phases: [...current.phases, timing] });
    };

    const nameHost = (endpointId: string, url: string) => {
      const current = get().exchanges[endpointId];
      if (current?.status === 'sending') record(endpointId, { ...current, host: hostOf(url) });
    };

    /** Sends a request; protected variables need the vault key on this computer (SPEC §5.6). */
    const sendRequest = async (
      requestId: string,
      request: HttpRequestSpec,
      variables: VariableContext,
      onPhase?: (timing: PhaseTiming) => void,
      options: HttpSendOptions = sendOptions(),
    ): Promise<HttpResponse> => {
      const ids = protectedIdsInRequest(request);
      if (ids.length === 0) {
        return http.send(requestId, request, options, undefined, onPhase);
      }
      if (!(await vault.getState().requestAccess('device'))) {
        throw new HttpSendError({ kind: 'vaultNotOpen' });
      }
      const payload: ProtectedPayload = {
        userId: vault.getState().userId,
        values: collectSealedValues(ids, variables),
      };
      vault
        .getState()
        .recordUse(ids)
        .catch((error: unknown) => console.error('Could not record the variable use', error));
      return http.send(requestId, request, options, payload, onPhase);
    };

    /** Accepting a certificate only covers the request itself, not the token one. */
    const optionsFor = (input: SendInput, url: string): HttpSendOptions => {
      const options = { ...sendOptions(), ...input.overrides };
      if (!input.trustedHosts?.includes(hostOf(url))) return options;
      return { ...options, ignoreSslErrors: true, keepToFirstHost: true };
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
          const { status, bodyText } = await sendRequest(
            tokenRequestId(requestId),
            request,
            input.variables,
          );
          return { status, bodyText };
        },
        tokenCache,
      );
    };

    const run = async (original: SendInput, requestId: string) => {
      const pre = await runPreScript(scripts, original);
      if (!isCurrent(original.endpointId, requestId)) return;
      if (!pre.ok) {
        return fail(
          original.endpointId,
          { kind: 'script', message: pre.report.failure?.message ?? '' },
          { script: pre.report },
        );
      }
      const input = pre.send;
      const rejectUnsent = (failure: SendFailure) =>
        fail(input.endpointId, failure, { script: pre.report });
      // Checked before the token request, so nothing leaves with a `{{name}}` in it.
      const { unresolved } = buildRequest(input);
      if (unresolved.length > 0) {
        return rejectUnsent({ kind: 'unresolvedVariables', names: unresolved });
      }
      const blank = missingPathParams(input.endpoint.url, input.endpoint.pathParams);
      if (blank.length > 0) return rejectUnsent({ kind: 'missingPathParams', names: blank });
      const oauth2Token = await fetchOAuth2Token(input, requestId);
      // A newer send or a cancellation may have replaced this one while the token was fetched.
      if (!isCurrent(input.endpointId, requestId)) return;
      const built = buildRequest({ ...input, oauth2Token });
      if (!built.ok) return rejectUnsent({ kind: 'relativeUrl' });
      nameHost(input.endpointId, maskRequest(built.request).url);
      try {
        const response = await sendRequest(
          requestId,
          built.request,
          input.variables,
          (timing) => addPhase(input.endpointId, requestId, timing),
          optionsFor(input, built.request.url),
        );
        if (!isCurrent(input.endpointId, requestId)) return;
        const script = await runPostScript(scripts, input, response, pre.report);
        if (!isCurrent(input.endpointId, requestId)) return;
        record(input.endpointId, {
          status: 'done',
          receivedAt: Date.now(),
          requestId,
          sent: maskRequest(built.request),
          template: built.request,
          sealedValues: sealedValuesOf(built.request, input),
          response,
          script,
        });
      } catch (error) {
        if (!isCurrent(input.endpointId, requestId)) return;
        fail(input.endpointId, toSendFailure(error), {
          sent: maskRequest(built.request),
          template: built.request,
          sealedValues: sealedValuesOf(built.request, input),
          script: pre.report,
        });
      }
    };

    return {
      exchanges: {},
      send: async (input) => {
        const requestId = newId();
        const current = get().exchanges[input.endpointId];
        record(input.endpointId, {
          status: 'sending',
          requestId,
          startedAt: Date.now(),
          phases: [],
          previous: current?.status === 'done' ? current : current?.previous,
        });
        // Sending again while in flight replaces the request, so the old one is stopped.
        if (current?.status === 'sending') void cancelRequest(current.requestId);
        try {
          await run(input, requestId);
        } catch (error) {
          if (!isCurrent(input.endpointId, requestId)) return;
          fail(input.endpointId, toSendFailure(error));
        }
      },
      cancel: async (endpointId) => {
        const current = get().exchanges[endpointId];
        if (current?.status !== 'sending') return;
        await cancelRequest(current.requestId);
      },
      restorePrevious: (endpointId) => {
        const current = get().exchanges[endpointId];
        if (current?.status === 'failed' && current.previous) record(endpointId, current.previous);
      },
    };
  });
}
