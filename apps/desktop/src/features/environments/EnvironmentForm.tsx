import type { ReactNode } from 'react';
import { changeAuthType } from '../../core/editor/body-auth-edit';
import type { Auth } from '../../core/model';
import { es } from '../../i18n/es';
import { CodeInput } from '../../ui/code-input/CodeInput';
import type { VariableInfoProvider } from '../../ui/code-input/variable-highlight';
import { RichText } from '../../ui/RichText';
import { AuthFields } from '../endpoint-editor/AuthEditor';
import type { EnvironmentDraft } from './use-environment-drafts';

const AUTH_TYPES: Auth['type'][] = ['inherit', 'none', 'bearer', 'basic', 'apikey', 'oauth2'];
const FIELD_CLASS = 'flex flex-col gap-1 text-fg-muted';
const INPUT_CLASS =
  'rounded-md border border-border-strong bg-field px-2.25 py-1.5 text-fg focus:border-accent focus:outline-none';

interface EnvironmentFormProps {
  draft: EnvironmentDraft;
  /** The auth type the collection gives to environments that inherit it. */
  inheritedType: Auth['type'];
  nameTaken: boolean;
  variableInfo: VariableInfoProvider;
  onChange: (draft: EnvironmentDraft) => void;
  /** Shown under the fields, e.g. the variables of the environment. */
  children?: ReactNode;
}

export function EnvironmentForm({
  draft,
  inheritedType,
  nameTaken,
  variableInfo,
  onChange,
  children,
}: EnvironmentFormProps) {
  const copy = es.environments;
  const labelOf = (type: Auth['type']) =>
    type === 'inherit'
      ? copy.inheritFromCollection(es.editor.auth[inheritedType])
      : es.editor.auth[type];

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <label className={FIELD_CLASS}>
          {copy.name}
          <input
            value={draft.name}
            aria-invalid={nameTaken}
            className={INPUT_CLASS}
            onChange={(event) => onChange({ ...draft, name: event.target.value })}
          />
        </label>
        <label className={FIELD_CLASS}>
          {copy.auth}
          <select
            value={draft.auth.type}
            className={INPUT_CLASS}
            onChange={(event) =>
              onChange({
                ...draft,
                auth: changeAuthType(draft.auth, event.target.value as Auth['type']),
              })
            }
          >
            {AUTH_TYPES.map((type) => (
              <option key={type} value={type}>
                {labelOf(type)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {nameTaken && (
        <p role="alert" className="-mt-2 text-xs text-method-delete">
          {copy.form.nameTaken}
        </p>
      )}
      <AuthFields
        auth={draft.auth}
        variableInfo={variableInfo}
        onChange={(auth) => onChange({ ...draft, auth })}
      />
      <label className={FIELD_CLASS}>
        {copy.form.baseUrlOptional}
        <CodeInput
          ariaLabel={copy.form.baseUrlOptional}
          placeholder={copy.baseUrlPlaceholder}
          value={draft.baseUrl}
          variableInfo={variableInfo}
          onChange={(baseUrl) => onChange({ ...draft, baseUrl })}
        />
        <span className="text-xs">
          <RichText text={copy.baseUrlHint} />
        </span>
      </label>
      {children}
    </div>
  );
}
