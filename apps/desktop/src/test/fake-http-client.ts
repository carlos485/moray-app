import type { HttpRequestSpec } from '../core/request/types';
import {
  HttpSendError,
  type HttpClient,
  type HttpFailure,
  type HttpResponse,
  type HttpSendOptions,
  type PhaseTiming,
  type ProtectedPayload,
} from '../data/http/http-client';

export function httpResponse(overrides: Partial<HttpResponse> = {}): HttpResponse {
  return {
    status: 200,
    statusText: 'OK',
    headers: [{ name: 'Content-Type', value: 'application/json' }],
    bodyText: '{"ok":true}',
    size: 11,
    timeMs: 42,
    phases: [],
    httpVersion: 'HTTP/1.1',
    serverAddress: null,
    redirects: [],
    ...overrides,
  };
}

interface PendingSend {
  requestId: string;
  request: HttpRequestSpec;
  resolve: (response: HttpResponse) => void;
  reject: (failure: HttpFailure) => void;
  reportPhase: (timing: PhaseTiming) => void;
}

export interface FakeHttpClient extends HttpClient {
  sent: {
    requestId: string;
    request: HttpRequestSpec;
    options: HttpSendOptions;
    protectedValues?: ProtectedPayload;
  }[];
  cancelled: string[];
  /** Sends that have not been answered yet; answer them to finish a request on demand. */
  pending: PendingSend[];
  /** Answers every future send immediately with this response, or fails it with this failure. */
  respondWith: (outcome: HttpResponse | HttpFailure) => void;
}

function isFailure(outcome: HttpResponse | HttpFailure): outcome is HttpFailure {
  return 'kind' in outcome;
}

/** Stands in for the Tauri command: records what was sent and lets tests decide the answer. */
export function createFakeHttpClient(): FakeHttpClient {
  let outcome: HttpResponse | HttpFailure | null = null;
  const fake: FakeHttpClient = {
    sent: [],
    cancelled: [],
    pending: [],
    respondWith: (next) => {
      outcome = next;
    },
    send: (requestId, request, options, protectedValues, onPhase) => {
      fake.sent.push({ requestId, request, options, protectedValues });
      if (outcome) {
        return isFailure(outcome)
          ? Promise.reject(new HttpSendError(outcome))
          : Promise.resolve(outcome);
      }
      return new Promise<HttpResponse>((resolve, reject) => {
        fake.pending.push({
          requestId,
          request,
          reportPhase: (timing) => onPhase?.(timing),
          resolve,
          reject: (failure) => reject(new HttpSendError(failure)),
        });
      });
    },
    cancel: (requestId) => {
      fake.cancelled.push(requestId);
      fake.pending
        .filter((entry) => entry.requestId === requestId)
        .forEach((entry) => entry.reject({ kind: 'cancelled' }));
      return Promise.resolve();
    },
  };
  return fake;
}
