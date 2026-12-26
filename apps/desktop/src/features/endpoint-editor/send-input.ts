import type { TrustedHost } from '../../core/settings/settings';
import type { EndpointRecord } from '../../data/local/records';
import type { SendInput } from '../../state/response-store';
import type { EditorContext } from './editor-context';

/** An endpoint as it is sent with the active environment. */
export function sendInputFor(
  endpoint: EndpointRecord,
  context: EditorContext,
  trusted: TrustedHost[],
): SendInput {
  return {
    endpointId: endpoint.id,
    endpoint,
    variables: context.variables,
    baseUrl: context.baseUrl,
    environmentAuth: context.environment?.auth ?? null,
    collectionAuth: context.collection?.auth ?? null,
    preScript: endpoint.preScript,
    postScript: endpoint.postScript,
    trustedHosts: trusted
      .filter((entry) => entry.environmentId === context.environment?.id)
      .map((entry) => entry.host),
  };
}
