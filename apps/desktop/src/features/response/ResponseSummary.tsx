import {
  formatDuration,
  formatSize,
  statusClass,
  type StatusClass,
} from '../../core/response/format';
import { isSlow } from '../../core/response/view';
import type { HttpResponse } from '../../data/http/http-client';
import { es } from '../../i18n/es';
import type { ScriptReport } from '../../state/script-flow';

const STATUS_CLASS: Record<StatusClass, string> = {
  informational: 'bg-chip text-fg-muted',
  success: 'bg-method-get/10 text-method-get',
  redirect: 'bg-method-put/10 text-method-put',
  'client-error': 'bg-method-post/10 text-method-post',
  'server-error': 'bg-method-delete/10 text-method-delete',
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

export function ResponseSummary({
  response,
  script,
}: {
  response: HttpResponse;
  script: ScriptReport;
}) {
  return (
    <p className="flex flex-wrap items-center gap-3 text-xs" aria-label={es.response.panel}>
      <strong
        className={`rounded px-2 py-0.5 font-mono text-sm ${STATUS_CLASS[statusClass(response.status)]}`}
      >
        {es.response.status(response.status, response.statusText)}
      </strong>
      <span className="text-fg-muted">{formatDuration(response.timeMs)}</span>
      <span className="text-fg-muted">{formatSize(response.size)}</span>
      {isSlow(response.timeMs) && <span className="text-warn">{es.response.slow}</span>}
      {response.redirects.length > 0 && (
        <span className="text-method-put">
          {es.response.redirect.after(response.redirects.length)}
        </span>
      )}
      <TestsBadge script={script} />
    </p>
  );
}
