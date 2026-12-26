import { useState, type ReactNode } from 'react';
import { formatDuration } from '../../core/response/format';
import { es } from '../../i18n/es';
import type { FailedExchange } from '../../state/response-store';
import { ConsoleView } from './ScriptReportView';
import { SentRequest } from './SentRequest';

type Tab = 'body' | 'console' | 'sent';

const TABS: Tab[] = ['body', 'console', 'sent'];

export interface Explanation {
  title: string;
  points: string[];
  actions: ReactNode;
}

function ExplanationView({ title, points, actions }: Explanation) {
  return (
    <div role="alert" className="flex h-full flex-col items-center justify-center gap-2">
      <p className="font-semibold">{title}</p>
      <ul className="max-w-lg list-disc pl-5 text-sm text-fg-muted">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      <div className="flex flex-wrap justify-center gap-2">{actions}</div>
    </div>
  );
}

/** A request that left but never got an answer: why, and what to do about it. */
export function NoResponseView({
  exchange,
  explanation,
}: {
  exchange: FailedExchange;
  explanation: Explanation;
}) {
  const [tab, setTab] = useState<Tab>('body');
  const copy = es.response.noResponse;
  return (
    <>
      <p className="flex flex-wrap items-center gap-3 text-xs">
        <strong className="rounded bg-method-delete/10 px-2 py-0.5 text-sm text-method-delete">
          {copy.badge}
        </strong>
        <span className="text-fg-muted">{formatDuration(exchange.elapsedMs)}</span>
        <span className="text-fg-muted">{copy.noStatus}</span>
      </p>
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
          </button>
        ))}
      </div>
      <div role="tabpanel" id="response-tabpanel" className="min-h-0 flex-1 overflow-y-auto">
        {tab === 'body' && <ExplanationView {...explanation} />}
        {tab === 'console' && <ConsoleView report={exchange.script} />}
        {tab === 'sent' && exchange.sent && (
          <SentRequest
            request={exchange.sent}
            template={exchange.template}
            sealedValues={exchange.sealedValues}
          />
        )}
      </div>
    </>
  );
}
