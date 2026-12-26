import type { ReactNode } from 'react';
import { changeAuthType } from '../../core/editor/body-auth-edit';
import type { Auth } from '../../core/model';
import { es } from '../../i18n/es';
import { CodeInput } from '../../ui/code-input/CodeInput';
import type { VariableInfoProvider } from '../../ui/code-input/variable-highlight';

const API_KEY_LOCATIONS = ['header', 'query'] as const;
const SELECT_CLASS = 'rounded border border-border-strong bg-field px-2 py-1';

interface FieldSpec {
  key: string;
  label: string;
}

const FIELDS: Partial<Record<Auth['type'], FieldSpec[]>> = {
  bearer: [{ key: 'token', label: es.editor.auth.token }],
  basic: [
    { key: 'username', label: es.editor.auth.username },
    { key: 'password', label: es.editor.auth.password },
  ],
  apikey: [
    { key: 'key', label: es.editor.auth.keyName },
    { key: 'value', label: es.editor.auth.keyValue },
  ],
  oauth2: [
    { key: 'tokenUrl', label: es.editor.auth.tokenUrl },
    { key: 'clientId', label: es.editor.auth.clientId },
    { key: 'clientSecret', label: es.editor.auth.clientSecret },
    { key: 'scope', label: es.editor.auth.scope },
  ],
};

interface AuthFieldsProps {
  auth: Auth;
  onChange: (auth: Auth) => void;
  variableInfo: VariableInfoProvider;
}

export function AuthFields({ auth, onChange, variableInfo }: AuthFieldsProps) {
  const fields = FIELDS[auth.type] ?? [];
  const values = auth as unknown as Record<string, string | undefined>;

  return (
    <div className="flex flex-col gap-2">
      {fields.map((field) => (
        <label key={field.key} className="flex flex-col gap-1 text-sm">
          {field.label}
          <CodeInput
            ariaLabel={field.label}
            value={values[field.key] ?? ''}
            variableInfo={variableInfo}
            onChange={(value) => onChange({ ...auth, [field.key]: value } as Auth)}
          />
        </label>
      ))}
      {auth.type === 'apikey' && (
        <label className="flex items-center gap-2 text-sm">
          {es.editor.auth.addTo}
          <select
            value={auth.in}
            className={SELECT_CLASS}
            onChange={(event) =>
              onChange({ ...auth, in: event.target.value as (typeof API_KEY_LOCATIONS)[number] })
            }
          >
            {API_KEY_LOCATIONS.map((location) => (
              <option key={location} value={location}>
                {es.editor.auth[location]}
              </option>
            ))}
          </select>
        </label>
      )}
      {fields.length > 0 && <p className="text-xs text-fg-muted">{es.editor.auth.secretsHint}</p>}
    </div>
  );
}

interface AuthEditorProps extends AuthFieldsProps {
  /** Auth types the user can pick; a collection, for instance, has nothing to inherit from. */
  types: Auth['type'][];
  /** Explains where the effective auth comes from while the type is `inherit`. */
  inheritNote?: ReactNode;
}

export function AuthEditor({ auth, onChange, variableInfo, types, inheritNote }: AuthEditorProps) {
  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-center gap-2 text-sm">
        {es.editor.auth.type}
        <select
          value={auth.type}
          className={SELECT_CLASS}
          onChange={(event) => onChange(changeAuthType(auth, event.target.value as Auth['type']))}
        >
          {types.map((type) => (
            <option key={type} value={type}>
              {es.editor.auth[type]}
            </option>
          ))}
        </select>
      </label>
      {auth.type === 'inherit' && inheritNote}
      {auth.type === 'none' && (
        <p className="text-sm text-fg-muted">{es.editor.auth.noneMessage}</p>
      )}
      <AuthFields auth={auth} onChange={onChange} variableInfo={variableInfo} />
    </div>
  );
}
