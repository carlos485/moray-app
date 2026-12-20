const MS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const DAYS_BEFORE_DATE = 7;

export type Age =
  | { unit: 'now' }
  | { unit: 'minutes' | 'hours' | 'days'; amount: number }
  | { unit: 'yesterday' }
  | { unit: 'date'; date: Date };

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/**
 * How long ago something happened, in the units a person says it: minutes today, «ayer»,
 * days for a week, then the date. The words live in `i18n`.
 */
export function describeAge(iso: string, now: Date = new Date()): Age {
  const then = new Date(iso);
  const minutes = Math.floor((now.getTime() - then.getTime()) / MS_PER_MINUTE);
  if (Number.isNaN(minutes) || minutes < 1) return { unit: 'now' };
  if (minutes < MINUTES_PER_HOUR) return { unit: 'minutes', amount: minutes };
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  if (hours < HOURS_PER_DAY && then.getDate() === now.getDate()) {
    return { unit: 'hours', amount: hours };
  }
  const dayGap = Math.round(
    (startOfDay(now) - startOfDay(then)) / (MS_PER_MINUTE * 60 * HOURS_PER_DAY),
  );
  if (dayGap === 1) return { unit: 'yesterday' };
  if (dayGap < DAYS_BEFORE_DATE) return { unit: 'days', amount: dayGap };
  return { unit: 'date', date: then };
}
