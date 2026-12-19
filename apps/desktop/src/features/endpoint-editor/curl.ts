import { toCurl } from '../../core/request/curl';
import { buildRequest } from '../../core/request/build';
import type { EndpointRecord } from '../../data/local/records';
import type { EditorContext } from './editor-context';

export type CurlResult = { ok: true; curl: string } | { ok: false };

/** Protected variables stay as opaque markers: the cURL never carries their clear value (SPEC §5.6). */
export function curlFor(endpoint: EndpointRecord, context: EditorContext): CurlResult {
  const built = buildRequest({
    endpoint,
    variables: context.variables,
    baseUrl: context.baseUrl,
    environmentAuth: context.environment?.auth ?? null,
    collectionAuth: context.collection?.auth ?? null,
  });
  return built.ok ? { ok: true, curl: toCurl(built.request) } : { ok: false };
}
