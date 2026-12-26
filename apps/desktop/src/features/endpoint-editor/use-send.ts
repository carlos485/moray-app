import { useCallback } from 'react';
import type { EndpointRecord } from '../../data/local/records';
import type { Exchange, SendInput } from '../../state/response-store';
import { useResponses, useStores } from '../../state/stores-context';
import type { EditorContext } from './editor-context';
import { sendInputFor } from './send-input';

interface SendControls {
  exchange: Exchange | undefined;
  isSending: boolean;
  send: (overrides?: SendInput['overrides']) => void;
  cancel: () => void;
  restorePrevious: () => void;
}

/** Sends the endpoint as the user sees it (draft included) with the active environment. */
export function useSend(endpoint: EndpointRecord, context: EditorContext): SendControls {
  const { response, settings } = useStores();
  const exchange = useResponses((state) => state.exchanges[endpoint.id]);
  const isSending = exchange?.status === 'sending';

  const send = useCallback(
    (overrides?: SendInput['overrides']) => {
      const { trustedHosts } = settings.getState().settings;
      const input = sendInputFor(endpoint, context, trustedHosts);
      void response.getState().send({ ...input, overrides });
    },
    [response, settings, endpoint, context],
  );

  const cancel = useCallback(() => {
    void response.getState().cancel(endpoint.id);
  }, [response, endpoint.id]);

  const restorePrevious = useCallback(() => {
    response.getState().restorePrevious(endpoint.id);
  }, [response, endpoint.id]);

  return { exchange, isSending, send, cancel, restorePrevious };
}
