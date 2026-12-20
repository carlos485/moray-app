import { describe, expect, it } from 'vitest';
import { masterKeyStrength } from './strength';

describe('masterKeyStrength', () => {
  it('should_be_zero_when_empty_and_one_when_below_the_minimum', () => {
    expect(masterKeyStrength('')).toBe(0);
    expect(masterKeyStrength('short1!')).toBe(1);
    expect(masterKeyStrength('elevenchars')).toBe(1);
  });

  it('should_accept_the_minimum_length_as_acceptable', () => {
    expect(masterKeyStrength('twelvecharsx')).toBe(2);
  });

  it('should_rate_a_long_or_varied_key_as_good', () => {
    expect(masterKeyStrength('sixteencharsonly')).toBe(3);
    expect(masterKeyStrength('Abc123!xyz-ok')).toBe(3);
  });

  it('should_rate_the_design_example_as_good', () => {
    expect(masterKeyStrength('andenes-de-moray-2026')).toBe(3);
  });

  it('should_rate_a_very_long_varied_key_as_very_good', () => {
    expect(masterKeyStrength('Andenes-de-Moray-2026-ok!')).toBe(4);
  });

  it('should_not_reward_length_alone_beyond_good', () => {
    expect(masterKeyStrength('a'.repeat(40))).toBe(3);
  });
});
