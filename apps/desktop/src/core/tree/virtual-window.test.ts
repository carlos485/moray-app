import { describe, expect, it } from 'vitest';
import { OVERSCAN_ROWS, VIRTUALIZE_FROM, visibleRows } from './virtual-window';

const base = { rowHeight: 28, scrollTop: 0, viewportHeight: 280 };

describe('visibleRows', () => {
  it('should_draw_every_row_below_the_threshold', () => {
    expect(visibleRows({ ...base, rowCount: VIRTUALIZE_FROM - 1 })).toEqual({
      start: 0,
      end: VIRTUALIZE_FROM - 1,
    });
  });

  it('should_draw_only_the_viewport_plus_overscan_from_the_threshold', () => {
    const window = visibleRows({ ...base, rowCount: 5000 });

    expect(window).toEqual({ start: 0, end: 10 + OVERSCAN_ROWS });
  });

  it('should_follow_the_scroll_position', () => {
    const window = visibleRows({ ...base, rowCount: 5000, scrollTop: 28 * 1000 });

    expect(window).toEqual({ start: 1000 - OVERSCAN_ROWS, end: 1000 + 10 + OVERSCAN_ROWS });
  });

  it('should_stop_at_the_last_row', () => {
    const window = visibleRows({ ...base, rowCount: 600, scrollTop: 28 * 10_000 });

    expect(window.end).toBe(600);
    expect(window.start).toBeLessThan(600);
  });

  it('should_treat_a_negative_scroll_as_the_top', () => {
    expect(visibleRows({ ...base, rowCount: 5000, scrollTop: -400 }).start).toBe(0);
  });

  it('should_draw_every_row_when_the_row_height_is_unknown', () => {
    expect(visibleRows({ ...base, rowHeight: 0, rowCount: 5000 })).toEqual({ start: 0, end: 5000 });
  });
});
