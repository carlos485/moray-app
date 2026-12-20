import { describe, expect, it } from 'vitest';
import { adjacentEndpointId } from './workspace-logic';

describe('adjacentEndpointId', () => {
  const ids = ['a', 'b', 'c'];

  it('should_move_forward_and_backward', () => {
    expect(adjacentEndpointId(ids, 'a', 1)).toBe('b');
    expect(adjacentEndpointId(ids, 'c', -1)).toBe('b');
  });

  it('should_wrap_around_at_both_ends', () => {
    expect(adjacentEndpointId(ids, 'c', 1)).toBe('a');
    expect(adjacentEndpointId(ids, 'a', -1)).toBe('c');
  });

  it('should_start_from_the_ends_when_nothing_is_selected', () => {
    expect(adjacentEndpointId(ids, null, 1)).toBe('a');
    expect(adjacentEndpointId(ids, null, -1)).toBe('c');
    expect(adjacentEndpointId(ids, 'gone', 1)).toBe('a');
  });

  it('should_return_null_without_open_endpoints', () => {
    expect(adjacentEndpointId([], null, 1)).toBeNull();
  });

  it('should_stay_on_the_only_open_endpoint', () => {
    expect(adjacentEndpointId(['a'], 'a', 1)).toBe('a');
  });
});
