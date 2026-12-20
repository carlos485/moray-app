import type { Age } from '../../core/format/age';
import { es } from '../../i18n/es';

/** «editada hace 5 min», «editada ayer», «editada el 2 dic». */
export function editedText(age: Age): string {
  const words = es.picker.edited;
  switch (age.unit) {
    case 'now':
      return words.now;
    case 'minutes':
      return words.minutes(age.amount);
    case 'hours':
      return words.hours(age.amount);
    case 'yesterday':
      return words.yesterday;
    case 'days':
      return words.days(age.amount);
    case 'date':
      return words.date(age.date.toLocaleDateString('es', { day: 'numeric', month: 'short' }));
  }
}
