import type { Auth } from '../../core/model';
import { es } from '../../i18n/es';
import type { VariableInfoProvider } from '../../ui/code-input/variable-highlight';
import { AuthEditor } from '../endpoint-editor/AuthEditor';

/** A collection is the root of the inheritance chain, so it cannot inherit (SPEC §7). */
const AUTH_TYPES: Auth['type'][] = ['none', 'bearer', 'basic', 'apikey', 'oauth2'];

interface CollectionAuthFormProps {
  auth: Auth;
  variableInfo: VariableInfoProvider;
  onChange: (auth: Auth) => void;
}

export function CollectionAuthForm({ auth, variableInfo, onChange }: CollectionAuthFormProps) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-fg-muted">{es.environments.collectionAuthHint}</p>
      <AuthEditor auth={auth} types={AUTH_TYPES} variableInfo={variableInfo} onChange={onChange} />
    </div>
  );
}
