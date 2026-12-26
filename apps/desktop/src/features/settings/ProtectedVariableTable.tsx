import type { ProtectedVariable } from '../../data/local/repositories/protected-variables';
import { es } from '../../i18n/es';
import { useProtectedVariables } from '../vault/use-protected-variables';
import { useVault } from '../vault/use-vault';
import { lastUsedText } from '../vault/vault-dates';
import type { SettingsPageProps } from './pages';
import { SettingsSection } from './SettingsSection';

function placeOf({ collectionName, environmentName }: ProtectedVariable): string {
  const copy = es.vault.page;
  if (collectionName === null) return copy.personal;
  return environmentName === null
    ? copy.inCollection(collectionName)
    : copy.inEnvironment(collectionName, environmentName);
}

export function ProtectedVariableTable({ onGoToVariable }: SettingsPageProps) {
  const variables = useProtectedVariables();
  const lastUsed = useVault((state) => state.lastUsed);
  const copy = es.vault.page;
  const collections = new Set(variables.flatMap(({ collectionId }) => collectionId ?? []));

  if (variables.length === 0) {
    return (
      <SettingsSection title={copy.variables}>
        <p className="text-fg-muted">{copy.noVariables}</p>
      </SettingsSection>
    );
  }
  return (
    <SettingsSection title={copy.variables}>
      <table className="w-full border-collapse text-left">
        <thead className="text-xs text-fg-muted">
          <tr className="border-b border-border">
            <th className="py-1 font-medium">{copy.columns.name}</th>
            <th className="py-1 font-medium">{copy.columns.place}</th>
            <th className="py-1 font-medium">{copy.columns.lastUsed}</th>
            <th className="py-1">
              <span className="sr-only">{copy.columns.actions}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {variables.map((variable) => (
            <tr key={variable.id} className="border-b border-border">
              <td className="py-1.5 pr-2 font-mono break-all">{variable.key}</td>
              <td className="py-1.5 pr-2">{placeOf(variable)}</td>
              <td className="py-1.5 pr-2 text-fg-muted">{lastUsedText(lastUsed[variable.id])}</td>
              <td className="py-1.5 text-right">
                <button
                  type="button"
                  className="min-h-6 text-accent hover:underline"
                  onClick={() => onGoToVariable(variable)}
                >
                  {copy.goTo}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-fg-muted">{copy.summary(variables.length, collections.size)}</p>
    </SettingsSection>
  );
}
