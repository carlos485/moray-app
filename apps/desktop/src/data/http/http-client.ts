import { invoke } from '@tauri-apps/api/core';
import type { HttpHeader, HttpRequestSpec } from '../../core/request/types';

const SEND_COMMAND = 'http_send';
const CANCEL_COMMAND = 'http_cancel';

export interface HttpSendOptions {
  timeoutMs: number;
  followRedirects: boolean;
  ignoreSslErrors: boolean;
}

export interface HttpResponse {
  status: number;
  statusText: string;
  headers: HttpHeader[];
  /** `null` for binary bodies: only type and size are shown. */
  bodyText: string | null;
  size: number;
  timeMs: number;
}

export type HttpFailure =
  | { kind: 'invalidRequest'; message: string }
  | { kind: 'fileUnavailable'; path: string }
  | { kind: 'timeout' }
  | { kind: 'cancelled' }
  | { kind: 'network'; message: string };

export class HttpSendError extends Error {
  constructor(readonly failure: HttpFailure) {
    super(failure.kind);
    this.name = 'HttpSendError';
  }
}

export interface HttpClient {
  send(
    requestId: string,
    request: HttpRequestSpec,
    options: HttpSendOptions,
  ): Promise<HttpResponse>;
  cancel(requestId: string): Promise<void>;
}

function isHttpFailure(value: unknown): value is HttpFailure {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { kind?: unknown }).kind === 'string'
  );
}

export const tauriHttpClient: HttpClient = {
  async send(requestId, request, options) {
    try {
      return await invoke<HttpResponse>(SEND_COMMAND, { requestId, request, options });
    } catch (error) {
      if (isHttpFailure(error)) throw new HttpSendError(error);
      throw new HttpSendError({ kind: 'network', message: String(error) });
    }
  },
  async cancel(requestId) {
    await invoke(CANCEL_COMMAND, { requestId });
  },
};
