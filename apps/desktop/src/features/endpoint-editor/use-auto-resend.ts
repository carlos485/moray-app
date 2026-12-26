import { useCallback, useEffect, useState } from 'react';
import { isUnavailable } from '../../core/response/error-facts';
import type { Exchange } from '../../state/response-store';

const SECOND_MS = 1000;
const MAX_REPEATS = 30;

export interface AutoResend {
  /** Seconds left before sending again; `null` when nothing is scheduled. */
  remaining: number | null;
  /** Sends once after `seconds`, or every `seconds` until the service answers. */
  schedule: (seconds: number, repeat: boolean) => void;
  stop: () => void;
}

interface Plan {
  every: number;
  remaining: number;
  repeats: number;
}

/** Repeating goes on only while the service keeps being unavailable. */
function isStillNeeded(exchange: Exchange | undefined): boolean {
  if (exchange?.status === 'sending') return true;
  return exchange?.status === 'done' && isUnavailable(exchange.response.status);
}

/** Lives in the editor, so leaving the endpoint also stops it. */
export function useAutoResend(exchange: Exchange | undefined, send: () => void): AutoResend {
  const [plan, setPlan] = useState<Plan | null>(null);
  const isSending = exchange?.status === 'sending';
  const isDropped = plan !== null && plan.repeats > 0 && !isStillNeeded(exchange);

  useEffect(() => {
    if (!plan || isSending) return;
    const timer = setTimeout(() => {
      if (isDropped) return setPlan(null);
      if (plan.remaining > 1) return setPlan({ ...plan, remaining: plan.remaining - 1 });
      send();
      const repeats = plan.repeats - 1;
      setPlan(repeats > 0 ? { ...plan, remaining: plan.every, repeats } : null);
    }, SECOND_MS);
    return () => clearTimeout(timer);
  }, [plan, isSending, isDropped, send]);

  const schedule = useCallback((seconds: number, repeat: boolean) => {
    const every = Math.max(seconds, 1);
    setPlan({ every, remaining: every, repeats: repeat ? MAX_REPEATS : 0 });
  }, []);
  const stop = useCallback(() => setPlan(null), []);

  return { remaining: isDropped ? null : (plan?.remaining ?? null), schedule, stop };
}
