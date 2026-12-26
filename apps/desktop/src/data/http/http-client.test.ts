import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { HttpRequestSpec } from '../../core/request/types';
import { HttpSendError, tauriHttpClient, type HttpSendOptions } from './http-client';

const invokeMock = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', () => ({
  invoke: invokeMock,
  Channel: class {
    onmessage: ((message: unknown) => void) | null = null;
  },
}));

const request: HttpRequestSpec = {
  method: 'GET',
  url: 'https://a.test',
  headers: [],
  body: { type: 'none' },
};
const options: HttpSendOptions = { timeoutMs: 1000, followRedirects: true, ignoreSslErrors: false };

beforeEach(() => {
  invokeMock.mockReset();
});

describe('tauriHttpClient', () => {
  it('should_invoke_http_send_with_camel_case_arguments_and_return_the_response', async () => {
    const response = {
      status: 200,
      statusText: 'OK',
      headers: [],
      bodyText: 'x',
      size: 1,
      timeMs: 3,
    };
    invokeMock.mockResolvedValue(response);

    const result = await tauriHttpClient.send('r1', request, options);

    expect(result).toBe(response);
    expect(invokeMock).toHaveBeenCalledWith('http_send', {
      requestId: 'r1',
      request,
      options,
      progress: expect.anything(),
    });
  });

  it('should_wrap_structured_failures_from_rust', async () => {
    invokeMock.mockRejectedValue({ kind: 'timeout' });

    await expect(tauriHttpClient.send('r1', request, options)).rejects.toMatchObject({
      failure: { kind: 'timeout' },
    });
  });

  it('should_wrap_unexpected_errors_as_network_failures', async () => {
    invokeMock.mockRejectedValue('boom');

    const error = await tauriHttpClient
      .send('r1', request, options)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(HttpSendError);
    expect((error as HttpSendError).failure).toEqual({
      kind: 'network',
      cause: 'other',
      message: 'boom',
    });
  });

  it('should_invoke_http_cancel_with_the_request_id', async () => {
    invokeMock.mockResolvedValue(undefined);

    await tauriHttpClient.cancel('r1');

    expect(invokeMock).toHaveBeenCalledWith('http_cancel', { requestId: 'r1' });
  });
});
