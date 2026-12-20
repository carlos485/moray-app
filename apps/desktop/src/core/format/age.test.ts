import { describe, expect, it } from 'vitest';
import { describeAge } from './age';

const now = new Date(2026, 11, 20, 15, 0, 0);
const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();

describe('describeAge', () => {
  it('should_say_now_for_less_than_a_minute', () => {
    expect(describeAge(ago(0), now)).toEqual({ unit: 'now' });
  });

  it('should_count_minutes_and_hours_within_the_same_day', () => {
    expect(describeAge(ago(5), now)).toEqual({ unit: 'minutes', amount: 5 });
    expect(describeAge(ago(125), now)).toEqual({ unit: 'hours', amount: 2 });
  });

  it('should_say_yesterday_for_the_previous_calendar_day', () => {
    expect(describeAge(new Date(2026, 11, 19, 8, 0).toISOString(), now)).toEqual({
      unit: 'yesterday',
    });
  });

  it('should_count_days_up_to_a_week', () => {
    expect(describeAge(new Date(2026, 11, 17, 9, 0).toISOString(), now)).toEqual({
      unit: 'days',
      amount: 3,
    });
  });

  it('should_give_the_date_after_a_week', () => {
    const old = new Date(2026, 11, 2, 9, 0);

    expect(describeAge(old.toISOString(), now)).toEqual({ unit: 'date', date: old });
  });

  it('should_treat_a_date_in_the_future_as_now', () => {
    expect(describeAge(ago(-30), now)).toEqual({ unit: 'now' });
  });

  it('should_treat_an_invalid_date_as_now', () => {
    expect(describeAge('not a date', now)).toEqual({ unit: 'now' });
  });
});
