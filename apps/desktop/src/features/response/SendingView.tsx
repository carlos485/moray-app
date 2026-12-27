import { useEffect, useState } from 'react';
import { formatDuration } from '../../core/response/format';
import { sendingSteps, type StepState } from '../../core/response/progress';
import type { HttpPhase, PhaseTiming } from '../../data/http/http-client';
import { es } from '../../i18n/es';
import { Logo } from '../../ui/watercolor/Logo';

const PHASES: HttpPhase[] = ['dns', 'connect', 'wait', 'download'];
const TICK_MS = 100;

const STEP_MARK: Record<StepState, string> = { done: '✓', current: '●', pending: '○' };
const STEP_CLASS: Record<StepState, string> = {
  done: 'text-ok',
  current: 'text-accent',
  pending: 'text-fg-muted',
};

function useElapsed(startedAt: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);
  return Math.max(now - startedAt, 0);
}

/** Escape cancels, unless it already meant something else where it was pressed. */
function useCancelOnEscape(onCancel: () => void) {
  useEffect(() => {
    const cancel = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      onCancel();
    };
    window.addEventListener('keydown', cancel);
    return () => window.removeEventListener('keydown', cancel);
  }, [onCancel]);
}

export function SendingView({
  startedAt,
  phases,
  host,
  onCancel,
}: {
  startedAt: number;
  phases: PhaseTiming[];
  host: string | undefined;
  onCancel: () => void;
}) {
  const elapsed = useElapsed(startedAt);
  useCancelOnEscape(onCancel);
  const copy = es.response.sendingView;

  return (
    <div className="flex h-full items-center justify-center gap-6">
      <span aria-hidden="true" className="animate-rings shrink-0 motion-reduce:animate-none">
        <Logo size={88} />
      </span>
      <div className="flex w-full max-w-sm flex-col gap-1 text-sm">
        <p className="flex justify-between font-semibold">
          <span role="status">{copy.title}</span>
          <span className="font-mono">{formatDuration(elapsed)}</span>
        </p>
        <ul>
          {sendingSteps(PHASES, phases, elapsed).map((step) => (
            <li key={step.phase} className="flex gap-2">
              <span aria-hidden="true" className={STEP_CLASS[step.state]}>
                {STEP_MARK[step.state]}
              </span>
              <span className={step.state === 'pending' ? 'text-fg-muted' : ''}>
                {step.phase === 'dns' && host ? copy.resolve(host) : copy.steps[step.phase]}
              </span>
              <span className="flex-1" />
              <span className="font-mono text-fg-muted">
                {step.ms === null ? '' : formatDuration(step.ms)}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-fg-muted">{copy.hint}</p>
      </div>
    </div>
  );
}
