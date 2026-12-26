import { resolveEffectiveAuth } from '../../core/auth/auth';
import { toCurl } from '../../core/request/curl';
import { findSetter, hasTypedId, variableIn } from '../../core/response/error-facts';
import type { EndpointRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import type { CollectionContent } from '../../state/collection-data-store';
import type { DoneExchange, Exchange } from '../../state/response-store';
import { useResponses, useStores } from '../../state/stores-context';
import type { AdviceContext } from '../response/ErrorAdvice';
import type { EditorContext } from './editor-context';
import { sendInputFor } from './send-input';
import type { AutoResend } from './use-auto-resend';

const FIRST_ERROR_STATUS = 400;

interface AdviceSource {
  collectionId: string;
  endpoint: EndpointRecord;
  content: CollectionContent;
  context: EditorContext;
  exchange: Exchange | undefined;
  autoResend: AutoResend;
  resend: () => void;
  goToTab: (tab: 'body' | 'auth') => void;
}

function authInUse(endpoint: EndpointRecord, context: EditorContext) {
  const { auth, source } = resolveEffectiveAuth({
    endpoint: endpoint.auth,
    environment: context.environment?.auth ?? null,
    collection: context.collection?.auth ?? null,
  });
  if (auth.type === 'none') return { label: null, token: null };
  const token = auth.type === 'bearer' ? variableIn(auth.token) : null;
  const type = es.editor.auth[auth.type];
  const name = token ? `${type} {{${token}}}` : type;
  return { label: es.response.advice.unauthorized.from(name, source), token };
}

/** The sent request and its answer as text; protected values are already hidden. */
function exchangeText({ sent, response }: DoneExchange): string {
  return [
    toCurl(sent),
    '',
    `HTTP ${response.status} ${response.statusText}`,
    ...response.headers.map((header) => `${header.name}: ${header.value}`),
    '',
    response.bodyText ?? '',
  ].join('\n');
}

/** Everything the advice on an error response can offer for this endpoint. */
export function useAdvice(source: AdviceSource): AdviceContext {
  const { collectionId, endpoint, content, context, exchange, resend, goToTab } = source;
  const { response, settings, workspace } = useStores();
  const auth = authInUse(endpoint, context);
  const setter = auth.token ? findSetter(content.endpoints, auth.token) : undefined;
  const alternative = content.environments.find(
    (other) => other.id !== context.environment?.id && other.baseUrl,
  );
  const done = exchange?.status === 'done' ? exchange : undefined;
  const isRunningSetter = useResponses(
    (state) => setter !== undefined && state.exchanges[setter.id]?.status === 'sending',
  );

  const runAndResend = async (other: EndpointRecord) => {
    const { trustedHosts } = settings.getState().settings;
    await response.getState().send(sendInputFor(other, context, trustedHosts));
    const result = response.getState().exchanges[other.id];
    if (result?.status === 'done' && result.response.status < FIRST_ERROR_STATUS) resend();
  };

  return {
    environmentName: context.environment?.name ?? null,
    auth: auth.label,
    url: done?.sent.url ?? endpoint.url,
    hasTypedId: hasTypedId(endpoint.url),
    tokenSource:
      setter && auth.token && setter.id !== endpoint.id
        ? {
            variable: auth.token,
            name: setter.name,
            isRunning: isRunningSetter,
            run: () => void runAndResend(setter),
          }
        : null,
    alternative: alternative
      ? {
          name: alternative.name,
          switchTo: () =>
            void workspace.getState().setActiveEnvironment(collectionId, alternative.id),
        }
      : null,
    hasBody: endpoint.body.type !== 'none',
    autoResend: source.autoResend,
    goToBody: () => goToTab('body'),
    goToAuth: () => goToTab('auth'),
    resend,
    copyExchange: () => {
      if (done) void navigator.clipboard.writeText(exchangeText(done));
    },
  };
}
