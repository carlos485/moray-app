import { useState } from 'react';
import { formatDuration } from '../../core/response/format';
import { ageOf } from '../../core/response/progress';
import { es } from '../../i18n/es';
import type { DoneExchange } from '../../state/response-store';
import { Button } from '../../ui/Button';

interface CancelledViewProps {
  elapsedMs: number;
  previous: DoneExchange | undefined;
  onResend: () => void;
  onRestore: () => void;
}

export function CancelledView({ elapsedMs, previous, onResend, onRestore }: CancelledViewProps) {
  const copy = es.response.cancelledView;
  const [shownAt] = useState(() => Date.now());
  return (
    <div
      role="alert"
      className="flex h-full flex-col items-center justify-center gap-2 text-center"
    >
      <span className="rounded bg-chip px-2 py-0.5 text-xs text-fg-muted">{copy.badge}</span>
      <p className="font-semibold">{copy.title(formatDuration(elapsedMs))}</p>
      <p className="max-w-md text-sm text-fg-muted">{copy.detail}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="primary" onClick={onResend}>
          {copy.resend}
        </Button>
        {previous && (
          <Button onClick={onRestore}>
            {copy.restore(previous.response.status, ageOf(shownAt - previous.receivedAt))}
          </Button>
        )}
      </div>
    </div>
  );
}
