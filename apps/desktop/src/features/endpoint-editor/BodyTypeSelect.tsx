import { changeBodyType } from '../../core/editor/body-auth-edit';
import type { Body, Endpoint } from '../../core/model';
import { es } from '../../i18n/es';

const BODY_TYPES: Body['type'][] = ['none', 'json', 'text', 'urlencoded', 'form'];

interface BodyTypeSelectProps<Editable extends Endpoint> {
  endpoint: Editable;
  onChange: (endpoint: Editable) => void;
}

/** The body's format, at the end of the tab row where the design puts it («JSON ▾»). */
export function BodyTypeSelect<Editable extends Endpoint>({
  endpoint,
  onChange,
}: BodyTypeSelectProps<Editable>) {
  return (
    <select
      aria-label={es.editor.body.type}
      value={endpoint.body.type}
      className="self-center rounded bg-transparent px-1 text-[11px] text-fg-muted hover:text-fg"
      onChange={(event) =>
        onChange({
          ...endpoint,
          body: changeBodyType(endpoint.body, event.target.value as Body['type']),
        })
      }
    >
      {BODY_TYPES.map((type) => (
        <option key={type} value={type}>
          {es.editor.body[type]}
        </option>
      ))}
    </select>
  );
}
