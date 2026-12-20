import { describe, expect, it } from 'vitest';
import { AssertionFailure, createExpect } from './expect';
import { testMessages } from './test-fixtures';

const moray = createExpect(testMessages.matchers);

describe('matchers', () => {
  it('should_pass_each_matcher_when_the_expectation_holds', () => {
    expect(() => {
      moray(3).toBe(3);
      moray({ a: [1, { b: 2 }] }).toEqual({ a: [1, { b: 2 }] });
      moray('x').toBeTruthy();
      moray(0).toBeFalsy();
      moray([1, 2]).toContain(2);
      moray('hello world').toContain('lo w');
      moray('abc123').toMatch(/\d+/);
      moray('abc123').toMatch('c1');
      moray(5).toBeGreaterThan(4);
      moray(5).toBeLessThan(6);
      moray({ a: { b: [10] } }).toHaveProperty('a.b.0', 10);
      moray({ a: 1 }).toHaveProperty('a');
    }).not.toThrow();
  });

  it('should_throw_an_assertion_failure_with_the_formatted_message', () => {
    expect(() => moray('a').toBe('b')).toThrow(new AssertionFailure('"a" should be "b"'));
    expect(() => moray([1]).toContain(2)).toThrow('[1] should contain 2');
    expect(() => moray({}).toHaveProperty('x.y')).toThrow('{} should have "x.y"');
  });

  it('should_invert_every_matcher_with_not', () => {
    expect(() => {
      moray(1).not.toBe(2);
      moray([1]).not.toEqual([2]);
      moray(1).not.toBeFalsy();
      moray('a').not.toMatch(/b/);
      moray({}).not.toHaveProperty('a');
    }).not.toThrow();
    expect(() => moray(1).not.toBe(1)).toThrow('1 should not be 1');
  });

  it('should_not_treat_non_numbers_as_greater_or_less', () => {
    expect(() => moray('10').toBeGreaterThan(5)).toThrow();
    expect(() => moray(undefined).toBeLessThan(5)).toThrow();
  });

  it('should_distinguish_a_missing_property_from_an_undefined_value', () => {
    expect(() => moray({ a: undefined }).toHaveProperty('a')).not.toThrow();
    expect(() => moray({}).toHaveProperty('a')).toThrow();
  });
});
