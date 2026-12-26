import { describeAge } from '../../core/format/age';
import { es } from '../../i18n/es';

/** «18 dic». */
export function shortDate(date: Date): string {
  return date.toLocaleDateString('es', { day: 'numeric', month: 'short' });
}

export function lastUsedText(iso: string | undefined): string {
  const words = es.vault.page.used;
  if (!iso) return words.never;
  const age = describeAge(iso);
  switch (age.unit) {
    case 'now':
      return words.now;
    case 'yesterday':
      return words.yesterday;
    case 'date':
      return words.date(shortDate(age.date));
    default:
      return words[age.unit](age.amount);
  }
}
