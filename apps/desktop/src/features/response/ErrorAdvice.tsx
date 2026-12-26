import type { ReactNode } from 'react';
import type { ErrorFacts } from '../../core/response/error-facts';
import { es } from '../../i18n/es';
import { Button } from '../../ui/Button';
import type { AutoResend } from '../endpoint-editor/use-auto-resend';

const RETRY_EVERY_SECONDS = 10;

/** What the advice needs to know about the request, and where it can send the user. */
export interface AdviceContext {
  environmentName: string | null;
  /** The auth in use, as shown to the user, and where it is defined. */
  auth: string | null;
  url: string;
  hasTypedId: boolean;
  /** The endpoint whose script saves the token in use. */
  tokenSource: { variable: string; name: string; isRunning: boolean; run: () => void } | null;
  alternative: { name: string; switchTo: () => void } | null;
  hasBody: boolean;
  autoResend: AutoResend;
  goToBody: () => void;
  goToAuth: () => void;
  resend: () => void;
  copyExchange: () => void;
}

export type ResponseTabTarget = 'tests' | 'sent';

interface AdviceInput extends AdviceContext {
  failedTests: boolean;
  openTab: (tab: ResponseTabTarget) => void;
}

interface Advice {
  title: string;
  points: (string | null | false)[];
  actions: ReactNode;
}

type FactsOf<Kind extends ErrorFacts['kind']> = Extract<ErrorFacts, { kind: Kind }>;

const copy = es.response.advice;

function rejected(facts: FactsOf<'rejected'>, input: AdviceInput): Advice {
  return {
    title: copy.rejected.title,
    points: [
      facts.container !== null && copy.rejected.fields(facts.fields, facts.container),
      input.hasBody && copy.rejected.body,
      input.failedTests && copy.rejected.tests,
    ],
    actions: (
      <>
        {input.hasBody && <Button onClick={input.goToBody}>{copy.rejected.goToBody}</Button>}
        {input.failedTests && (
          <Button onClick={() => input.openTab('tests')}>{copy.rejected.seeTests}</Button>
        )}
      </>
    ),
  };
}

function unauthorized(facts: FactsOf<'unauthorized'>, input: AdviceInput): Advice {
  const { tokenSource } = input;
  return {
    title: facts.expired ? copy.unauthorized.expired : copy.unauthorized.rejected,
    points: [
      input.auth ? copy.unauthorized.auth(input.auth) : copy.unauthorized.noAuth,
      tokenSource && copy.unauthorized.source(tokenSource.variable, tokenSource.name),
      tokenSource && copy.unauthorized.runIt,
    ],
    actions: (
      <>
        {tokenSource && (
          <Button variant="primary" disabled={tokenSource.isRunning} onClick={tokenSource.run}>
            {copy.unauthorized.run(tokenSource.name)}
          </Button>
        )}
        <Button onClick={input.goToAuth}>{copy.unauthorized.seeAuth}</Button>
      </>
    ),
  };
}

function notFound(input: AdviceInput): Advice {
  const { alternative } = input;
  return {
    title: copy.notFound.title(input.environmentName),
    points: [
      copy.notFound.url(input.url),
      input.hasTypedId && copy.notFound.typedId,
      copy.notFound.compare,
    ],
    actions: (
      <>
        <Button onClick={() => input.openTab('sent')}>{copy.notFound.seeSent}</Button>
        {alternative && (
          <Button onClick={alternative.switchTo}>{copy.notFound.tryIn(alternative.name)}</Button>
        )}
      </>
    ),
  };
}

function rateLimited(facts: FactsOf<'rateLimited'>, input: AdviceInput): Advice {
  const { remaining, schedule, stop } = input.autoResend;
  const wait = facts.retryAfterSeconds;
  const resend =
    wait === null ? (
      <Button variant="primary" onClick={input.resend}>
        {copy.retry}
      </Button>
    ) : (
      <Button variant="primary" onClick={() => schedule(wait, false)}>
        {copy.rateLimited.resendIn(wait)}
      </Button>
    );
  return {
    title: copy.rateLimited.title,
    points: [
      facts.limit !== null && copy.rateLimited.limit(facts.limit),
      wait === null ? copy.rateLimited.unknownWait : copy.rateLimited.wait(wait),
    ],
    actions: remaining === null ? resend : <Button onClick={stop}>{copy.stop(remaining)}</Button>,
  };
}

function serverError(facts: FactsOf<'serverError'>, input: AdviceInput): Advice {
  const { requestId, traceFrame } = facts;
  return {
    title: copy.serverError.title,
    points: [
      traceFrame !== null && copy.serverError.trace(traceFrame),
      requestId !== null && copy.serverError.report(`${requestId.name}: ${requestId.value}`),
    ],
    actions: (
      <>
        {requestId && (
          <Button onClick={() => void navigator.clipboard.writeText(requestId.value)}>
            {copy.serverError.copyId}
          </Button>
        )}
        <Button onClick={input.copyExchange}>{copy.serverError.copyExchange}</Button>
      </>
    ),
  };
}

function unavailable(facts: FactsOf<'unavailable'>, input: AdviceInput): Advice {
  const { remaining, schedule, stop } = input.autoResend;
  return {
    title: copy.unavailable.title(input.environmentName),
    points: [
      facts.gateway ? copy.unavailable.gateway(facts.gateway) : copy.unavailable.proxy,
      copy.unavailable.later,
    ],
    actions: (
      <>
        <Button variant="primary" onClick={input.resend}>
          {copy.retry}
        </Button>
        {remaining === null ? (
          <Button onClick={() => schedule(RETRY_EVERY_SECONDS, true)}>
            {copy.unavailable.keepTrying(RETRY_EVERY_SECONDS)}
          </Button>
        ) : (
          <Button onClick={stop}>{copy.stop(remaining)}</Button>
        )}
      </>
    ),
  };
}

function adviceFor(facts: ErrorFacts, input: AdviceInput): Advice {
  switch (facts.kind) {
    case 'rejected':
      return rejected(facts, input);
    case 'unauthorized':
      return unauthorized(facts, input);
    case 'notFound':
      return notFound(input);
    case 'rateLimited':
      return rateLimited(facts, input);
    case 'serverError':
      return serverError(facts, input);
    case 'unavailable':
      return unavailable(facts, input);
  }
}

export function ErrorAdvice({ facts, ...input }: AdviceInput & { facts: ErrorFacts }) {
  const advice = adviceFor(facts, input);
  const points = advice.points.filter((point) => typeof point === 'string');
  return (
    <aside
      aria-label={copy.panel}
      className="flex w-80 max-w-[45%] shrink-0 flex-col gap-2 overflow-y-auto rounded-md border border-border bg-card p-3 text-sm"
    >
      <p className="font-semibold">{advice.title}</p>
      <ul className="list-disc break-words pl-4 text-fg-muted">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">{advice.actions}</div>
    </aside>
  );
}
