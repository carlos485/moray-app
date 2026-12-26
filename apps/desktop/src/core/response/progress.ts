/** Turns the phases already finished into the steps shown while a request travels. */

const SECONDS = 1000;
const MINUTES = 60 * SECONDS;
const HOURS = 60 * MINUTES;

export type StepState = 'done' | 'current' | 'pending';

export interface SendingStep<Phase> {
  phase: Phase;
  state: StepState;
  ms: number | null;
}

/**
 * `order` lists every phase as they happen. One that never reported before a later one did
 * (no name to resolve, for instance) is left out.
 */
export function sendingSteps<Phase>(
  order: readonly Phase[],
  finished: readonly { phase: Phase; ms: number }[],
  elapsed: number,
): SendingStep<Phase>[] {
  const reached = Math.max(-1, ...finished.map((timing) => order.indexOf(timing.phase)));
  const spent = finished.reduce((sum, timing) => sum + timing.ms, 0);
  return order.flatMap((phase, index): SendingStep<Phase>[] => {
    const own = finished.filter((timing) => timing.phase === phase);
    if (own.length > 0) {
      return [{ phase, state: 'done', ms: own.reduce((sum, timing) => sum + timing.ms, 0) }];
    }
    if (index < reached) return [];
    const isCurrent = index === reached + 1;
    return [
      {
        phase,
        state: isCurrent ? 'current' : 'pending',
        ms: isCurrent ? Math.max(elapsed - spent, 0) : null,
      },
    ];
  });
}

export interface Age {
  unit: 'seconds' | 'minutes' | 'hours';
  value: number;
}

export function ageOf(millis: number): Age {
  if (millis < MINUTES) return { unit: 'seconds', value: Math.floor(millis / SECONDS) };
  if (millis < HOURS) return { unit: 'minutes', value: Math.floor(millis / MINUTES) };
  return { unit: 'hours', value: Math.floor(millis / HOURS) };
}
