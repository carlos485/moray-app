import { es } from '../../i18n/es';
import type { VariableValueEditor } from './use-variable-value';

/** The "Secreta" and "Protegida" checkboxes of a variable dialog. */
export function SecurityFlags({ editor }: { editor: VariableValueEditor }) {
  const { isSecret, setIsSecret, isProtected, changeProtected } = editor;

  return (
    <>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={isSecret}
          disabled={isProtected}
          onChange={(event) => setIsSecret(event.target.checked)}
        />
        {es.variables.secret}
      </label>
      <label className="flex items-center gap-2" title={es.vault.protectedHint}>
        <input
          type="checkbox"
          checked={isProtected}
          onChange={(event) => void changeProtected(event.target.checked)}
        />
        {es.variables.protected}
      </label>
    </>
  );
}
