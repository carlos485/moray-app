import type { StrengthLevel } from '../../core/vault/strength';
import { es } from '../../i18n/es';

const BARS = [1, 2, 3, 4];
const FILLED_CLASS: Record<StrengthLevel, string> = {
  0: 'bg-sel',
  1: 'bg-method-delete',
  2: 'bg-warn',
  3: 'bg-ok',
  4: 'bg-ok',
};

/** Four bars that fill with the key's strength; the text is for screen readers. */
export function StrengthMeter({ level }: { level: StrengthLevel }) {
  return (
    <div role="img" aria-label={es.vault.wizard.strength[level]} className="flex gap-1">
      {BARS.map((bar) => (
        <span
          key={bar}
          className={`h-1 flex-1 rounded-sm ${bar <= level ? FILLED_CLASS[level] : 'bg-sel'}`}
        />
      ))}
    </div>
  );
}
