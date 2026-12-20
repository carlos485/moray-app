import { useState, type FormEvent } from 'react';
import type { Auth } from '../../core/model';
import { normalizeBaseUrl } from '../../core/url/url';
import type { EnvironmentRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import { Button } from '../../ui/Button';
import { CodeInput } from '../../ui/code-input/CodeInput';
import type { VariableInfoProvider } from '../../ui/code-input/variable-highlight';
import { AuthEditor } from '../endpoint-editor/AuthEditor';

const AUTH_TYPES: Auth['type'][] = ['inherit', 'none', 'bearer', 'basic', 'apikey', 'oauth2'];
const INHERIT: Auth = { type: 'inherit' };

interface EnvironmentFormProps {
  environment: EnvironmentRecord;
  variableInfo: VariableInfoProvider;
  onSave: (environment: EnvironmentRecord) => Promise<void>;
}

/** `null` auth means "inherit from the collection"; the editor models it as the `inherit` type. */
function toStoredAuth(auth: Auth): Auth | null {
  return auth.type === 'inherit' ? null : auth;
}

export function EnvironmentForm({ environment, variableInfo, onSave }: EnvironmentFormProps) {
  const [name, setName] = useState(environment.name);
  const [baseUrl, setBaseUrl] = useState(environment.baseUrl ?? '');
  const [auth, setAuth] = useState<Auth>(environment.auth ?? INHERIT);
  const [saved, setSaved] = useState(false);

  const next: EnvironmentRecord = {
    ...environment,
    name: name.trim(),
    baseUrl: normalizeBaseUrl(baseUrl) || null,
    auth: toStoredAuth(auth),
  };
  const isDirty = JSON.stringify(next) !== JSON.stringify(environment);

  /** Any change invalidates the "saved" confirmation. */
  const edit = <Value,>(setter: (value: Value) => void) => {
    return (value: Value) => {
      setSaved(false);
      setter(value);
    };
  };
  const changeName = edit(setName);
  const changeBaseUrl = edit(setBaseUrl);
  const changeAuth = edit(setAuth);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    await onSave(next);
    setSaved(true);
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm">
        {es.environments.name}
        <input
          value={name}
          className="rounded border border-border-strong bg-field px-2 py-1"
          onChange={(event) => changeName(event.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {es.environments.baseUrl}
        <CodeInput
          ariaLabel={es.environments.baseUrl}
          placeholder={es.environments.baseUrlPlaceholder}
          value={baseUrl}
          variableInfo={variableInfo}
          onChange={changeBaseUrl}
        />
        <span className="text-xs text-fg-muted">{es.environments.baseUrlHint}</span>
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm">{es.environments.auth}</legend>
        <AuthEditor
          auth={auth}
          types={AUTH_TYPES}
          variableInfo={variableInfo}
          inheritNote={<p className="text-sm text-fg-muted">{es.environments.authInheritNote}</p>}
          onChange={changeAuth}
        />
      </fieldset>
      <div className="flex items-center gap-3">
        <Button type="submit" variant="primary" disabled={!isDirty || next.name === ''}>
          {es.environments.saveChanges}
        </Button>
        {saved && (
          <span role="status" className="text-xs text-fg-muted">
            {es.environments.changesSaved}
          </span>
        )}
      </div>
    </form>
  );
}
