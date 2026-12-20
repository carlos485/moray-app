import { useState } from 'react';
import {
  formatDuration,
  formatSize,
  statusClass,
  type StatusClass,
} from '../../core/response/format';
import type { HttpResponse } from '../../data/http/http-client';
import { es } from '../../i18n/es';
import type { Exchange } from '../../state/response-store';
import { failureMessage } from './failure-message';
import { ResponseBody } from './ResponseBody';
import type { ScriptReport } from '../../state/script-flow';
import { ConsoleView, TestsView } from './ScriptReportView';
import { SentRequest } from './SentRequest';

type Tab = 'body' | 'headers' | 'tests' | 'console' | 'sent';

const TABS: Tab[] = ['body', 'headers', 'tests', 'console', 'sent'];

const STATUS_COLOR: Record<StatusClass, string> = {
  informational: 'text-fg-muted',
  success: 'text-method-get',
  redirect: 'text-method-put',
  'client-error': 'text-method-post',
  'server-error': 'text-method-delete',
};

function TestsBadge({ script }: { script: ScriptReport }) {
  const total = script.tests.length;
  if (total === 0) return null;
  const passed = script.tests.filter((test) => test.passed).length;
  return (
    <span className={passed === total ? 'text-ok' : 'text-method-delete'}>
      {es.scripts.report.badge(passed, total)}
    </span>
  );
}

function tabCount(id: Tab, exchange: Extract<Exchange, { status: 'done' }>): string | null {
  if (id === 'headers') return String(exchange.response.headers.length);
  const total = exchange.script.tests.length;
  if (id !== 'tests' || total === 0) return null;
  return `${exchange.script.tests.filter((test) => test.passed).length}/${total}`;
}

function Summary({ exchange }: { exchange: Extract<Exchange, { status: 'done' }> }) {
  const { response } = exchange;
  return (
    <p className="flex gap-3 text-sm" aria-label={es.response.panel}>
      <strong className={STATUS_COLOR[statusClass(response.status)]}>
        {es.response.status(response.status, response.statusText)}
      </strong>
      <span className="text-fg-muted">{formatDuration(response.timeMs)}</span>
      <span className="text-fg-muted">{formatSize(response.size)}</span>
      <TestsBadge script={exchange.script} />
    </p>
  );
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

function TabContent({
  tab,
  exchange,
}: {
  tab: Tab;
  exchange: Extract<Exchange, { status: 'done' }>;
}) {
  switch (tab) {
    case 'body':
      return <ResponseBody response={exchange.response} />;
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

function Notices({ failure, unresolved }: { failure?: string; unresolved: string[] }) {
  return (
    <>
      {failure && (
        <p role="alert" className="rounded border border-border bg-bar p-2 text-sm">
          {failure}
        </p>
      )}
      {unresolved.length > 0 && (
        <p role="status" className="text-xs text-method-post">
          {es.response.notices.unresolved(unresolved)}
        </p>
      )}
    </>
  );
}

function DoneView({ exchange }: { exchange: Extract<Exchange, { status: 'done' }> }) {
  const [tab, setTab] = useState<Tab>('body');
  return (
    <>
      <Summary exchange={exchange} />
      <Notices unresolved={exchange.unresolved} />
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
        <TabContent tab={tab} exchange={exchange} />
      </div>
    </>
  );
}

export function ResponsePanel({ exchange }: { exchange: Exchange | undefined }) {
  return (
    <section
      aria-label={es.response.panel}
      className="flex h-full min-h-0 flex-col gap-2 overflow-hidden"
    >
      {exchange === undefined && <p className="text-fg-muted">{es.response.idle}</p>}
      {exchange?.status === 'sending' && (
        <p role="status" className="text-fg-muted">
          {es.response.sending}
        </p>
      )}
      {exchange?.status === 'failed' && (
        <>
          <Notices failure={failureMessage(exchange.failure)} unresolved={exchange.unresolved} />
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
      )}
      {exchange?.status === 'done' && <DoneView exchange={exchange} />}
    </section>
  );
}
