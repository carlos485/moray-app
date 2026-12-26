import { MAX_PASSWORD_STRENGTH, measurePasswordStrength } from '../../core/session/credentials';
import { es } from '../../i18n/es';

const SEGMENTS = Array.from({ length: MAX_PASSWORD_STRENGTH }, (_, index) => index);

/** Four-segment meter under the new-password field. Segments fill as the password gets stronger. */
export function PasswordStrength({ password }: { password: string }) {
  const level = measurePasswordStrength(password);
  return (
    <span role="img" aria-label={es.auth.strength[level]} className="mt-0.5 flex gap-1">
      {SEGMENTS.map((segment) => (
        <span
          key={segment}
          className={`h-1 flex-1 rounded-sm ${segment < level ? 'bg-ok' : 'bg-border'}`}
        />
      ))}
    </span>
  );
}
