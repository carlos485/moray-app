import { describe, expect, it } from 'vitest';
import { isCompleteRecoveryCode, splitRecoveryCode } from './recovery-code';

describe('recovery code', () => {
  it('should_spread_a_pasted_code_over_the_six_boxes', () => {
    expect(splitRecoveryCode('abcd-efgh jkmn-pqrs-tvwx-yz01-extra')).toEqual([
      'ABCD',
      'EFGH',
      'JKMN',
      'PQRS',
      'TVWX',
      'YZ01',
    ]);
  });

  it('should_accept_only_complete_codes', () => {
    expect(isCompleteRecoveryCode('ABCD-EFGH-JKMN-PQRS-TVWX-YZ01')).toBe(true);
    expect(isCompleteRecoveryCode('ABCD-EFGH')).toBe(false);
    expect(isCompleteRecoveryCode('UUUU-UUUU-UUUU-UUUU-UUUU-UUUU')).toBe(false);
  });
});
