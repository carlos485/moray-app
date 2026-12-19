import { resolveEffectiveAuth, type AuthSource } from '../../core/auth/auth';
import type { Auth } from '../../core/model';
import { es } from '../../i18n/es';
import { AuthEditor } from './AuthEditor';
import type { EditorContext } from './editor-context';
import type { EndpointTabProps } from './tab-props';

const AUTH_TYPES: Auth['type'][] = ['inherit', 'none', 'bearer', 'basic', 'apikey', 'oauth2'];

const SOURCE_LABELS: Record<AuthSource, string> = {
  endpoint: es.editor.auth.sourceEndpoint,
  environment: es.editor.auth.sourceEnvironment,
  collection: es.editor.auth.sourceCollection,
};

function InheritedAuth({
  endpoint,
  context,
}: {
  endpoint: EndpointTabProps['endpoint'];
  context: EditorContext;
}) {
  const { auth, source } = resolveEffectiveAuth({
    endpoint: endpoint.auth,
    environment: context.environment?.auth ?? null,
    collection: context.collection?.auth ?? null,
  });
  return (
    <p className="text-sm text-fg-muted">
      {es.editor.auth.inheritedFrom(SOURCE_LABELS[source])}{' '}
      {es.editor.auth.effectiveType(es.editor.auth[auth.type])}
    </p>
  );
}

export function AuthTab({
  endpoint,
  onChange,
  variableInfo,
  context,
}: EndpointTabProps & { context: EditorContext }) {
  return (
    <AuthEditor
      auth={endpoint.auth}
      types={AUTH_TYPES}
      variableInfo={variableInfo}
      inheritNote={<InheritedAuth endpoint={endpoint} context={context} />}
      onChange={(auth) => onChange({ ...endpoint, auth })}
    />
  );
}
