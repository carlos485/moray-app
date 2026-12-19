import { useState } from 'react';
import type { Auth } from '../../core/model';
import { es } from '../../i18n/es';
import { Button } from '../../ui/Button';
import type { VariableInfoProvider } from '../../ui/code-input/variable-highlight';
import { AuthEditor } from '../endpoint-editor/AuthEditor';

/** A collection is the root of the inheritance chain, so it cannot inherit (SPEC §7). */
const AUTH_TYPES: Auth['type'][] = ['none', 'bearer', 'basic', 'apikey', 'oauth2'];
const NO_AUTH: Auth = { type: 'none' };

interface CollectionAuthFormProps {
  auth: Auth;
  variableInfo: VariableInfoProvider;
  onSave: (auth: Auth) => Promise<void>;
}

export function CollectionAuthForm({ auth, variableInfo, onSave }: CollectionAuthFormProps) {
  const stored = auth.type === 'inherit' ? NO_AUTH : auth;
  const [draft, setDraft] = useState<Auth>(stored);
  const [saved, setSaved] = useState(false);
  const isDirty = JSON.stringify(draft) !== JSON.stringify(stored);

  const save = async () => {
    await onSave(draft);
    setSaved(true);
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-fg-muted">{es.environments.collectionAuthHint}</p>
      <AuthEditor
        auth={draft}
        types={AUTH_TYPES}
        variableInfo={variableInfo}
        onChange={(next) => {
          setSaved(false);
          setDraft(next);
        }}
      />
      <div className="flex items-center gap-3">
        <Button variant="primary" disabled={!isDirty} onClick={() => void save()}>
          {es.environments.saveChanges}
        </Button>
        {saved && (
          <span role="status" className="text-xs text-fg-muted">
            {es.environments.changesSaved}
          </span>
        )}
      </div>
    </div>
  );
}
