import { useState } from 'react';
import { errorFacts } from '../../core/response/error-facts';
import type { HttpResponse } from '../../data/http/http-client';
import { es } from '../../i18n/es';
import type { DoneExchange, Exchange } from '../../state/response-store';
import { CancelledView } from './CancelledView';
import { ErrorAdvice, type AdviceContext } from './ErrorAdvice';
import { explainNoResponse, type NoResponseHelp } from './explain-no-response';
import { failureMessage } from './failure-message';
import { IdleView, type SendContext } from './IdleView';
import { NoResponseView } from './NoResponseView';
import { SendingView } from './SendingView';
import { RedirectBar } from './RedirectBar';
import { ResponseBody } from './ResponseBody';
import { ResponseSummary } from './ResponseSummary';
import { ConsoleView, TestsView } from './ScriptReportView';
import { SentRequest } from './SentRequest';
import { TimingsView } from './TimingsView';

type Tab = 'body' | 'headers' | 'tests' | 'console' | 'sent' | 'timings';

const TABS: Tab[] = ['body', 'headers', 'tests', 'console', 'sent', 'timings'];

function tabCount(id: Tab, exchange: DoneExchange): string | null {
  if (id === 'headers') return String(exchange.response.headers.length);
  const total = exchange.script.tests.length;
  if (id !== 'tests' || total === 0) return null;
  return `${exchange.script.tests.filter((test) => test.passed).length}/${total}`;
}

function HeadersList({ response }: { response: HttpResponse }) {
  if (response.headers.length === 0) {
    return <p className="text-fg-muted">{es.response.headersEmpty}</p>;
  }
  return (
    <dl className="font-mono text-sm">
      {response.headers.map((header, index) => (
        <div key={index} className="flex gap-2">
          <dt className="text-fg-muted">{header.name}:</dt>
          <dd className="break-all">{header.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function TabContent({ tab, exchange }: { tab: Exclude<Tab, 'body'>; exchange: DoneExchange }) {
  switch (tab) {
    case 'timings':
      return <TimingsView response={exchange.response} />;
    case 'headers':
      return <HeadersList response={exchange.response} />;
    case 'tests':
      return <TestsView report={exchange.script} />;
    case 'console':
      return <ConsoleView report={exchange.script} />;
    case 'sent':
      return (
        <SentRequest
          request={exchange.sent}
          template={exchange.template}
          sealedValues={exchange.sealedValues}
        />
      );
  }
}

function BodyPane({
  exchange,
  advice,
  openTab,
}: {
  exchange: DoneExchange;
  advice: AdviceContext;
  openTab: (tab: Tab) => void;
}) {
  const { response, script, requestId } = exchange;
  const facts = errorFacts(response.status, response.headers, response.bodyText);
  return (
    <div className="flex h-full min-h-0 gap-3">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
        <RedirectBar redirects={response.redirects} />
        <div className="min-h-0 flex-1">
          <ResponseBody requestId={requestId} response={response} />
        </div>
      </div>
      {facts && (
        <ErrorAdvice
          {...advice}
          facts={facts}
          failedTests={script.tests.some((test) => !test.passed)}
          openTab={openTab}
        />
      )}
    </div>
  );
}

function DoneView({ exchange, advice }: { exchange: DoneExchange; advice: AdviceContext }) {
  const [tab, setTab] = useState<Tab>('body');
  return (
    <>
      <ResponseSummary response={exchange.response} script={exchange.script} />
      <div
        role="tablist"
        aria-label={es.response.tabsLabel}
        className="flex gap-1 border-b border-border"
      >
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls="response-tabpanel"
            className={`-mb-px border-b-2 px-3 py-1 text-sm ${
              tab === id
                ? 'border-accent text-fg'
                : 'border-transparent text-fg-muted hover:text-fg'
            }`}
            onClick={() => setTab(id)}
          >
            {es.response.tabs[id]}
            {tabCount(id, exchange) && (
              <span aria-hidden="true" className="text-fg-muted">
                {' '}
                {tabCount(id, exchange)}
              </span>
            )}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="response-tabpanel" className="min-h-0 flex-1 overflow-y-auto">
        {tab === 'body' ? (
          <BodyPane exchange={exchange} advice={advice} openTab={setTab} />
        ) : (
          <TabContent tab={tab} exchange={exchange} />
        )}
      </div>
    </>
  );
}

interface ResponsePanelProps {
  exchange: Exchange | undefined;
  context: SendContext;
  onSend: NoResponseHelp['onSend'];
  onCancel: () => void;
  onRestore: () => void;
  help: Omit<NoResponseHelp, 'onSend'>;
  advice: AdviceContext;
}

function FailedView({ exchange }: { exchange: Extract<Exchange, { status: 'failed' }> }) {
  return (
    <>
      <p role="alert" className="rounded border border-border bg-bar p-2 text-sm">
        {failureMessage(exchange.failure)}
      </p>
      {exchange.script.logs.length > 0 && <ConsoleView report={exchange.script} />}
      {exchange.sent && (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <SentRequest
            request={exchange.sent}
            template={exchange.template}
            sealedValues={exchange.sealedValues}
          />
        </div>
      )}
    </>
  );
}

function PanelContent(props: ResponsePanelProps) {
  const { exchange, context, onSend, onCancel, onRestore, help } = props;
  if (exchange === undefined) return <IdleView {...context} />;
  if (exchange.status === 'sending') {
    return (
      <SendingView
        startedAt={exchange.startedAt}
        phases={exchange.phases}
        host={exchange.host}
        onCancel={onCancel}
      />
    );
  }
  if (exchange.status === 'done') {
    // A new answer starts on its body again.
    return <DoneView key={exchange.requestId} exchange={exchange} advice={props.advice} />;
  }
  if (exchange.failure.kind === 'cancelled') {
    return (
      <CancelledView
        elapsedMs={exchange.elapsedMs}
        previous={exchange.previous}
        onResend={() => onSend()}
        onRestore={onRestore}
      />
    );
  }
  const explanation = explainNoResponse(exchange, { ...help, onSend });
  if (!explanation) return <FailedView exchange={exchange} />;
  return <NoResponseView exchange={exchange} explanation={explanation} />;
}

export function ResponsePanel(props: ResponsePanelProps) {
  return (
    <section
      aria-label={es.response.panel}
      className="flex h-full min-h-0 flex-col gap-2 overflow-hidden"
    >
      <PanelContent {...props} />
    </section>
  );
}
