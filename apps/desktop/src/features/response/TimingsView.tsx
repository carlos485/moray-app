import { formatDuration } from '../../core/response/format';
import { timingBars } from '../../core/response/view';
import type { HttpPhase, HttpResponse } from '../../data/http/http-client';
import { es } from '../../i18n/es';

const PHASE_CLASS: Record<HttpPhase, string> = {
  dns: 'bg-[#7fa38a]',
  connect: 'bg-[#d9a441]',
  wait: 'bg-accent',
  download: 'bg-[#3f63b8]',
};

const ROW = 'grid grid-cols-[9rem_minmax(0,1fr)_5rem] items-center gap-3';

export function TimingsView({ response }: { response: HttpResponse }) {
  const copy = es.response.timings;
  return (
    <div className="flex max-w-3xl flex-col gap-2 pt-1 text-sm">
      {timingBars(response.phases).map((bar) => (
        <div key={bar.phase} className={ROW}>
          <span>{copy.phases[bar.phase]}</span>
          <div className="relative h-3.5 rounded-sm bg-chip" aria-hidden="true">
            <div
              className={`absolute inset-y-0 rounded-sm ${PHASE_CLASS[bar.phase]}`}
              style={{ left: `${bar.offset}%`, width: `${bar.width}%` }}
            />
          </div>
          <span className="text-right font-mono">{formatDuration(bar.ms)}</span>
        </div>
      ))}
      <div className={`${ROW} border-t border-border pt-2 font-semibold`}>
        <span>{copy.total}</span>
        <span />
        <span className="text-right font-mono">{formatDuration(response.timeMs)}</span>
      </div>
      <div className="flex flex-wrap gap-6 text-xs text-fg-muted">
        {response.serverAddress && <span>{copy.server(response.serverAddress)}</span>}
        <span>{response.httpVersion}</span>
      </div>
    </div>
  );
}
