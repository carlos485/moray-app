import { hostOf } from '../../core/url/host';
import { es } from '../../i18n/es';
import type { FailedExchange } from '../../state/response-store';
import { Button } from '../../ui/Button';
import type { AppActions } from '../layout/app-actions';
import type { Explanation } from './NoResponseView';
import { TrustHostButton } from './TrustHostButton';

/** Waiting longer is offered once, for this request only. */
const PATIENT_TIMEOUT_MS = 120_000;

export interface ResponseEnvironment {
  id: string;
  name: string;
}

export interface NoResponseHelp {
  environment: ResponseEnvironment | null;
  /** Another environment with its own base URL, to try the request there. */
  alternative: ResponseEnvironment | null;
  onSend: (overrides?: { timeoutMs: number }) => void;
  onSwitchEnvironment: (environmentId: string) => void;
  actions: AppActions;
}

function retry(help: NoResponseHelp, label: string = es.response.noResponse.retry) {
  return (
    <Button variant="primary" onClick={() => help.onSend()}>
      {label}
    </Button>
  );
}

function timedOut(exchange: FailedExchange, help: NoResponseHelp): Explanation {
  const copy = es.response.noResponse.timeout;
  const connected = exchange.phases.some((timing) => timing.phase === 'connect');
  return {
    title: copy.title(Math.round(exchange.elapsedMs / 1000)),
    points: [connected ? copy.connected : copy.unreached, copy.limit],
    actions: (
      <>
        {retry(help)}
        <Button onClick={() => help.onSend({ timeoutMs: PATIENT_TIMEOUT_MS })}>
          {copy.waitLonger}
        </Button>
        <Button onClick={() => help.actions.openSettings('editor')}>{copy.changeLimit}</Button>
      </>
    ),
  };
}

function refused(host: string, help: NoResponseHelp): Explanation {
  const copy = es.response.noResponse.refused;
  const { environment, alternative } = help;
  return {
    title: copy.title(host),
    points: [copy.detail, ...(environment ? [copy.environment(environment.name)] : [])],
    actions: (
      <>
        {retry(help)}
        {alternative && (
          <Button onClick={() => help.onSwitchEnvironment(alternative.id)}>
            {copy.switchTo(alternative.name)}
          </Button>
        )}
      </>
    ),
  };
}

function unresolvedName(host: string, help: NoResponseHelp): Explanation {
  const copy = es.response.noResponse.dns;
  const { environment } = help;
  return {
    title: copy.title(host),
    points: [copy.detail(environment?.name ?? null)],
    actions: (
      <>
        {retry(help)}
        {environment && (
          <Button onClick={() => help.actions.openEnvironments(environment.id)}>
            {copy.edit(environment.name)}
          </Button>
        )}
      </>
    ),
  };
}

function untrusted(host: string, help: NoResponseHelp): Explanation {
  const copy = es.response.noResponse.certificate;
  const { environment } = help;
  return {
    title: copy.title(host),
    points: [copy.detail, environment ? copy.internal(environment.name) : copy.noEnvironment],
    actions: (
      <>
        {retry(help)}
        {environment && (
          <TrustHostButton host={host} environment={environment} onTrusted={() => help.onSend()} />
        )}
      </>
    ),
  };
}

/** `null` for failures that never reached the network: those keep their plain notice. */
export function explainNoResponse(
  exchange: FailedExchange,
  help: NoResponseHelp,
): Explanation | null {
  const { failure, sent } = exchange;
  if (failure.kind === 'timeout') return timedOut(exchange, help);
  if (failure.kind !== 'network' || !sent) return null;
  const host = hostOf(sent.url);
  switch (failure.cause) {
    case 'refused':
      return refused(host, help);
    case 'dns':
      return unresolvedName(host, help);
    case 'certificate':
      return untrusted(host, help);
    case 'other':
      return {
        title: es.response.noResponse.other(host),
        points: [failure.message],
        actions: retry(help),
      };
  }
}
