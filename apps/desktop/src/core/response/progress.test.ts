import { describe, expect, it } from 'vitest';
import { ageOf, sendingSteps } from './progress';

const ORDER = ['dns', 'connect', 'wait', 'download'] as const;

describe('sending steps', () => {
  it('should_mark_the_first_phase_as_current_before_any_report', () => {
    expect(sendingSteps(ORDER, [], 40)[0]).toEqual({ phase: 'dns', state: 'current', ms: 40 });
  });

  it('should_drop_a_skipped_phase_and_time_the_current_one', () => {
    expect(sendingSteps(ORDER, [{ phase: 'connect', ms: 30 }], 100)).toEqual([
      { phase: 'connect', state: 'done', ms: 30 },
      { phase: 'wait', state: 'current', ms: 70 },
      { phase: 'download', state: 'pending', ms: null },
    ]);
  });

  it('should_tell_how_long_ago_something_happened', () => {
    expect(ageOf(59_999)).toEqual({ unit: 'seconds', value: 59 });
    expect(ageOf(600_000)).toEqual({ unit: 'minutes', value: 10 });
    expect(ageOf(7_200_000)).toEqual({ unit: 'hours', value: 2 });
  });
});
